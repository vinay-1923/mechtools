# MECHTOOLS Mobile — Sales Executive Field App

Expo (React Native + TypeScript) app for the Sales Executive daily workflow:
duty tracking, customer visits, and orders. Talks to the NestJS backend in
`apps/backend` via `docs/API.md`.

## Getting started

```bash
cd apps/mobile
npm install   # if not already installed via the monorepo root
npx expo start
```

Then press `i` / `a` / `w` for iOS simulator / Android emulator / web, or
scan the QR code with Expo Go on a physical device.

### Pointing at the backend

The API base URL comes from `EXPO_PUBLIC_API_URL` (see `app.config.ts`),
defaulting to `http://localhost:4000/api/v1`. Copy `.env.example` to `.env`
and adjust if needed:

- **iOS simulator / web**: `http://localhost:4000/api/v1` works as-is (the
  simulator shares the host machine's network stack).
- **Physical device**: replace `localhost` with your development machine's
  LAN IP, e.g. `http://192.168.1.23:4000/api/v1`. The device and the backend
  must be on the same network.
- **Android emulator**: either use your machine's LAN IP, or the emulator's
  special host alias `http://10.0.2.2:4000/api/v1`.

### Demo login

Seeded Sales Executive account (see `docs/API.md`): `sales1@mechforce.com` /
`ChangeMe@123`. The app rejects login for any other role — this is a
single-role field app by design.

## What's built

- **Auth** — staff login, AsyncStorage-persisted session, automatic
  access-token refresh on 401 (via `/auth/refresh`), forced logout when
  refresh fails, auto-redirect to the app if a valid session exists on
  launch.
- **Dashboard (Home tab)** — Start/End Duty toggle (GPS via `expo-location`,
  `POST /gps/duty/start` / `/duty/end`), duty status banner, foreground
  location pings every 60s while on duty (`POST /gps/ping`), and quick
  counts from `GET /reports/dashboard` + today's visit count from
  `GET /gps/visits`.
- **Customers tab** — scoped list (server already filters to the logged-in
  Sales Executive), search, pull-to-refresh, "Add Customer" form
  (`POST /customers`, matches `CreateCustomerDto`). Customer detail screen:
  info, order history, Create Order shortcut, Check In / Check Out
  (`POST /gps/visits/check-in` / `check-out`) with optional notes and an
  optional visit photo (camera or library, `POST /documents/upload`,
  `type=VISIT_PHOTO`), and a Customer PO upload button
  (`type=CUSTOMER_PO`).
- **Orders tab** — scoped list, status filter chips, pull-to-refresh, "New
  Order" flow (pick a customer if none was pre-selected, browse/search
  products via `GET /products`, quantity steppers, remarks, submit via
  `POST /orders`). Order detail: items, subtotal, dispatch/tracking info
  (when present), full status history, "Repeat Order"
  (`POST /orders/:id/repeat`).
- **Visit History tab** — all past visits with check-in/out timestamps,
  duration, and a straight-line check-in→check-out distance estimate
  (haversine, computed client-side — the API doesn't return a route
  distance per visit, only for duty logs).
- **Profile tab** — user info, logout (`POST /auth/logout`, clears local
  session either way).
- **Edit Customer** — reachable from the customer detail screen; shares its
  form with "Add Customer" via `src/components/CustomerForm.tsx`
  (`PATCH /customers/:id`).
- **Category filter** on the New Order product browser
  (`GET /products/categories`), alongside the existing text search.

Every list/detail screen has a loading skeleton, an error state with a
**Retry** button (not a silent failure), and an empty state — this targets
a field app on unreliable connections.

## Testing

```bash
npm test        # jest unit tests for src/utils (validation, geo/haversine)
npm run typecheck
```

Unit tests cover pure logic only (phone/email validation, distance
calculation) — deliberately not `jest-expo`/React Native component testing,
to keep the test setup lightweight for this app's size. `npx expo export
--platform android` is the practical smoke test for "does the whole app
still bundle" (see the root README's verification steps).

A search icon in the header (every tab) opens a global search screen
(`GET /search?q=`) across the sales executive's own customers and orders,
tapping through to the matching detail screen.

## What's stubbed / not wired

- Anything Admin/Store-Manager/Super-Admin-only (order approve/reject/
  cancel/delay/priority, inventory, users, WhatsApp, most of `/reports`,
  audit log, `GET /gps/live`) — intentionally out of scope per the spec
  (this is a single-role Sales Executive app).
- `GET /customers/:id/transfer-history` and customer transfer — Admin-only,
  not applicable to this role.

## Design notes / tradeoffs

- **Enums duplicated, not imported from `@mechtools/shared`.** Rather than
  wiring Metro's `watchFolders`/`disableHierarchicalLookup` for monorepo
  resolution, the small set of enums/labels used by mobile are duplicated
  in `src/constants/enums.ts` with a comment pointing back to the source of
  truth. This was the faster, lower-risk path to a working app; if the
  three packages need to stay in lockstep long-term, wiring up the shared
  package via Metro config is the next step.
- **Light + dark mode**: both are implemented (`src/context/ThemeContext.tsx`,
  driven by `useColorScheme`), not a light-only fallback.
- **Foreground-only location tracking.** Pings fire on a `setInterval` while
  the app is in the foreground and on duty; there's no `expo-task-manager`
  background task. This is called out explicitly in the task brief as
  acceptable scope — a background task would survive app backgrounding but
  adds native config complexity.
- **State management**: React Context (`AuthContext`, `DutyContext`,
  `ThemeContext`) plus a small `useAsync` hook per screen for server state
  (load/refresh/error). No React Query — the API surface here is small
  enough that the extra dependency wasn't worth it.
- **Tokens in AsyncStorage**, not `expo-secure-store` — acceptable for this
  build per the task brief; swapping the storage backend in
  `src/api/tokenStore.ts` would be the production hardening step.

## Verification performed

- `npx tsc --noEmit` — passes with zero errors.
- `npx expo export --platform android --platform ios` — both bundles build
  successfully (no runtime import errors); `dist/` and `.expo/` were
  deleted afterwards, they're git-ignored anyway.
