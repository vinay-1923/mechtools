# MECHTOOLS Web

Next.js 14 (App Router) app covering the staff dashboard (`/dashboard/*`,
role-gated) and the customer self-service portal (`/portal/*`, OTP login).
Talks to the NestJS backend in `apps/backend` — see `docs/API.md` for the
full API contract.

## Getting started

```bash
cd apps/web
cp .env.local.example .env.local   # NEXT_PUBLIC_API_URL, defaults to http://localhost:4000/api/v1
npm install   # if not already installed via the monorepo root
npm run dev   # http://localhost:3000
```

Demo staff accounts (seeded via `npm run prisma:seed --workspace apps/backend`):
`admin@mechforce.com` / `ChangeMe@123` (Super Admin), plus Admin, Sales
Executive, and Store Manager variants — see `docs/API.md`.

## Structure

- `app/dashboard/*` — staff dashboard, role-gated nav (`lib/nav.ts`), one
  page per module (customers, orders, inventory, dispatch, GPS, reports,
  notifications, audit log, users, settings).
- `app/portal/*` — customer OTP login + order placement/tracking.
- `lib/api-client.ts` — fetch wrapper with JWT auth, refresh-on-401, and the
  `{success, data}` envelope unwrap.
- `lib/auth-context.tsx` — session state for both staff and customer logins.
- `components/ui/*` — hand-built Tailwind primitives (button, table, dialog,
  etc.) — no external component library.

## Testing

```bash
npm run test         # Vitest — pure logic in lib/utils.ts
npm run build        # production build + type check
npm run test:e2e      # Playwright smoke tests against a running stack
```

`npm run test` covers pure formatting/validation helpers (`lib/utils.ts`) —
fast, no server required. `test:e2e` requires the backend (migrated +
seeded) and this app both already running — see `e2e/README.md` for the
exact steps. The e2e suite covers staff login/logout, route guarding, and
navigation across every dashboard module, including regression coverage for
a pagination-filter bug this project hit in development (see
`docs/ARCHITECTURE.md`). There is no component-level (React Testing
Library) suite yet — component correctness is covered by the e2e suite
(real browser, real backend) plus TypeScript's static checking on every
build.
