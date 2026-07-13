# MECHTOOLS — Deployment Guide

## 1. Local development (no Docker)

Prerequisites: Node.js 20+, PostgreSQL 16 (local install or any reachable instance).

```bash
git clone <repo> mechtools && cd mechtools
npm install

# Backend
cp apps/backend/.env.example apps/backend/.env
# edit apps/backend/.env — at minimum set DATABASE_URL to your local Postgres
npm run prisma:migrate --workspace apps/backend   # creates tables
npm run prisma:seed --workspace apps/backend      # seeds demo accounts (see docs/API.md)
npm run dev:backend                                # http://localhost:4000

# Web (separate terminal)
cp apps/web/.env.local.example apps/web/.env.local  # if present
npm run dev:web                                     # http://localhost:3000

# Mobile (separate terminal)
cd apps/mobile && npx expo start
```

Swagger/OpenAPI docs are served live at `http://localhost:4000/api/docs` whenever
the backend is running — this is the authoritative, always-in-sync API reference;
`docs/API.md` in this repo is the human-readable companion.

## 2. Docker Compose (single host / staging)

```bash
cp .env.example .env   # fill in real secrets before anything internet-facing
docker compose up --build -d
```

This brings up three services:

| Service | Port | Notes |
|---|---|---|
| `postgres` | 5432 | Named volume `pgdata` — persists across restarts |
| `backend` | 4000 | Runs `prisma migrate deploy` on boot, then the compiled server. Uploaded files persist in the `uploads` volume. |
| `web` | 3000 | Built with `NEXT_PUBLIC_API_URL` baked in at build time — rebuild the image if the backend's public URL changes |

Check health: `curl http://localhost:4000/api/v1/health/ready` (checks the API
and its database connection, no auth required); `curl http://localhost:3000`.
Point your load balancer / ECS target group health check at `/api/v1/health/ready`.

The `backend` service only runs `prisma migrate deploy` on boot, not the demo
seed — seed a fresh deployment explicitly:
```bash
docker compose exec backend npm run prisma:seed
```

Both Dockerfiles have been build- and run-verified end-to-end (containers
booting against a real Postgres, migrations, seed, and full API requests
through the containerized services) — not just reviewed as text.

**Before exposing this to the internet:**
- Replace every default secret in `.env` (`JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`,
  `SEED_SUPER_ADMIN_PASSWORD`) — the checked-in defaults are dev-only.
- Put a reverse proxy (nginx / Caddy / an ALB) in front of both `web` and `backend`
  with TLS termination; do not expose Postgres's 5432 publicly.
- Set `STORAGE_DRIVER=s3` and the `AWS_*` variables once you have a bucket (see
  below) — the local-disk driver is fine for a single-host demo but doesn't
  survive container replacement and doesn't scale past one backend instance.
- Set `WHATSAPP_PROVIDER=cloud` with real Meta WhatsApp Cloud API credentials
  once you have a business account — `mock` only logs messages, it never sends.

## 3. AWS reference deployment

This platform has no AWS-specific code lock-in — it's a standard containerized
Node/Postgres app, so any container platform works. A pragmatic AWS shape:

```
Route 53 → ACM (TLS) → Application Load Balancer
                              │
                ┌─────────────┴─────────────┐
                │                           │
          Target group: web            Target group: backend
          (ECS Fargate service,        (ECS Fargate service,
           apps/web/Dockerfile)         apps/backend/Dockerfile)
                                              │
                                    ┌─────────┴─────────┐
                                    │                   │
                              RDS PostgreSQL       S3 bucket
                              (Multi-AZ)           (uploads: challans,
                                                     packing slips, photos)
```

**Steps:**

1. **Database**: provision an RDS PostgreSQL 16 instance (Multi-AZ for
   production). Get the connection string into `DATABASE_URL`.
2. **Object storage**: create an S3 bucket for uploads. Set
   `STORAGE_DRIVER=s3`, `AWS_S3_BUCKET`, `AWS_REGION`; grant the backend's task
   role `s3:PutObject`/`s3:GetObject` on that bucket (prefer an IAM task role
   over long-lived access keys — the `@aws-sdk/client-s3` client in
   `StorageService` picks up credentials from the environment automatically,
   including an ECS task role, with no code change needed).
3. **Container images**: build and push both Dockerfiles to ECR:
   ```bash
   aws ecr get-login-password | docker login --username AWS --password-stdin <account>.dkr.ecr.<region>.amazonaws.com
   docker build -f apps/backend/Dockerfile -t <ecr-repo-backend>:latest .
   docker build -f apps/web/Dockerfile --build-arg NEXT_PUBLIC_API_URL=https://api.yourdomain.com/api/v1 -t <ecr-repo-web>:latest .
   docker push <ecr-repo-backend>:latest
   docker push <ecr-repo-web>:latest
   ```
4. **ECS Fargate**: one service per image, behind one ALB with two target
   groups routed by host header (`app.yourdomain.com` → web,
   `api.yourdomain.com` → backend) or by path prefix if you'd rather keep one
   domain. Run `prisma migrate deploy` as a one-off ECS task (or an init
   container) before the backend service's first rollout of a new schema
   version — never run migrations from developer laptops against production.
5. **Secrets**: put `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`,
   `DATABASE_URL`, and WhatsApp credentials in AWS Secrets Manager or SSM
   Parameter Store, injected as task-definition secrets — not plain
   environment variables in the task definition JSON.
6. **Backups**: enable RDS automated backups (this satisfies the
   "Automatic Backups" requirement at the data layer); S3 versioning on the
   uploads bucket covers document history.
7. **Autoscaling**: both services are stateless (uploads live in S3, sessions
   are JWTs, not server-side sessions) so they scale horizontally with a plain
   ECS Service Auto Scaling target-tracking policy on CPU/requests — no sticky
   sessions needed.
8. **Mobile**: `apps/mobile` is distributed via EAS Build / the App Store /
   Play Store, not deployed as infrastructure — point `EXPO_PUBLIC_API_URL` at
   the same `api.yourdomain.com` used by the web app.

## 4. CI/CD sketch (not wired up in this repo — see below)

A minimal pipeline per push to `main`:

```
lint + typecheck + unit tests (backend, web)
        │
        ▼
docker build (backend, web) → push to ECR
        │
        ▼
run `prisma migrate deploy` against the target DB
        │
        ▼
force new deployment on the ECS services (or `docker compose pull && up -d`
for a single-host setup)
```

No workflow file is checked in yet — wire this into GitHub Actions /
CodePipeline once a real AWS account and ECR repos exist; the steps above are
exactly what the workflow should run, in order.
