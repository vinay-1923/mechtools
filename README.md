# MECHTOOLS

A cloud-based Order, Customer & Dispatch Management Platform for **MECHFORCE**.
Not accounting/GST software — this is a customer, order, dispatch, inventory
visibility, and field-sales-team management system.

## What's here

```
apps/backend   NestJS + Prisma + PostgreSQL REST API (JWT auth, RBAC, business logic)
apps/web       Next.js staff dashboard + customer self-service portal
apps/mobile    Expo/React Native Sales Executive field app
packages/shared Shared TypeScript enums/types used by web + mobile
docs/          ER diagram, API reference, architecture notes, deployment guide
docker-compose.yml   Postgres + backend + web, one command to run everything
```

## Quick start

```bash
npm install
cp apps/backend/.env.example apps/backend/.env   # point DATABASE_URL at your Postgres
npm run prisma:migrate --workspace apps/backend
npm run prisma:seed --workspace apps/backend      # demo accounts, see docs/API.md
npm run dev:backend     # http://localhost:4000  (Swagger at /api/docs)
npm run dev:web         # http://localhost:3000
cd apps/mobile && npx expo start
```

Or, with Docker:

```bash
cp .env.example .env
docker compose up --build
```

Full instructions: [`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md).

## Documentation

- [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) — module boundaries, how RBAC
  and row-level scoping actually work, the order→dispatch→inventory data flow.
- [`docs/ER_DIAGRAM.md`](docs/ER_DIAGRAM.md) — full entity relationship diagram
  (Mermaid) generated from `prisma/schema.prisma`.
- [`docs/API.md`](docs/API.md) — REST API reference (every endpoint, roles,
  request/response shapes). Live interactive docs at `/api/docs` when the
  backend is running.
- [`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md) — local dev, Docker Compose, and
  an AWS (ECS Fargate + RDS + S3) reference deployment.

## Roles

Super Admin, Admin, Sales Executive, Store Manager, Customer (OTP login) — see
`docs/API.md` for exactly what each role can do and see. Row-level scoping
(e.g. "a Sales Executive only ever sees their own assigned customers") is
enforced server-side in the service layer, not just hidden in the UI.

## Tests

```bash
npm run test:backend            # 42 unit tests (Jest)
npm run test --workspace apps/web   # Vitest — pure lib/utils.ts logic
npm run test:web:e2e            # Playwright, needs backend+web running (see apps/web/e2e/README.md)
npm run test:mobile             # utils unit tests (Jest)
```

- **Backend** — auth (staff login, customer OTP), the ownership-scoping rules
  in `CustomersService`/`OrdersService`, the multi-warehouse stock
  reservation/release/fulfillment ledger in `InventoryService`, the
  status-transition guards in `DispatchService`, and the duty/visit guards
  and haversine distance calculation in `GpsService`.
- **Web** — Vitest unit tests for formatting/validation helpers, plus
  Playwright smoke tests against the real running stack (not mocks): staff
  login/logout, route guarding, and navigation across every
  dashboard module. See `apps/web/e2e/README.md`.
- **Mobile** — Jest unit tests for the pure validation/geo utility functions.
  See `apps/mobile/README.md`.
