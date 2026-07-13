# End-to-end tests

Playwright smoke tests that exercise the real running stack (web + backend +
Postgres) — not mocks. They cover the security-sensitive paths and the two
regressions this project actually hit in development (the pagination-filter
DTO bug on Orders and Audit Log).

## Running

1. Start Postgres and the backend, migrated and seeded (see the root README
   or `docs/DEPLOYMENT.md`).
2. Start the web app: `npm run dev --workspace apps/web` (or `next start`
   against a production build).
3. From `apps/web`: `npm run test:e2e`

Override the target URLs with `E2E_BASE_URL` (web) if not running on the
defaults (`http://localhost:3000` web, `http://localhost:4000/api/v1`
backend, baked into `apps/web/.env.local`).

## Browser

`playwright.config.ts` points `executablePath` at the Chromium already
installed in this environment (`/opt/pw-browsers/chromium`) rather than
downloading one — set `PLAYWRIGHT_CHROMIUM_PATH` to override if running
elsewhere, or remove `launchOptions.executablePath` to let Playwright manage
its own browser install.
