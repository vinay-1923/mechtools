# MECHTOOLS — Architecture

## Goals this architecture optimizes for

1. **Modularity** — every business capability (customers, orders, dispatch,
   inventory, GPS, WhatsApp, reports...) is a self-contained NestJS module with
   its own controller/service/DTOs. A module can be replaced or rewritten
   without touching its siblings, as long as it keeps honoring the interface
   the rest of the system depends on (its exported service's public methods).
2. **Row-level, not just route-level, access control** — role gates
   (`@Roles(...)` + `RolesGuard`) decide *which endpoints* a role can call.
   Service-layer scoping (`scopeWhere(user)` / `assertOwnership(...)` helpers
   in `CustomersService`, `OrdersService`) decides *which rows* they see —
   this is what makes "Sales Executive only sees their own customers" actually
   true, not just a UI-level convention.
3. **A single source of truth for the data model** — `prisma/schema.prisma`.
   Enums are mirrored (not imported) into `packages/shared` so browser/React
   Native clients don't need a Prisma dependency, but the database schema
   itself is never duplicated.

## Monorepo layout

```
mechtools/
├── apps/
│   ├── backend/    NestJS + Prisma + PostgreSQL REST API
│   ├── web/        Next.js — staff dashboard + customer portal
│   └── mobile/     Expo/React Native — Sales Executive field app
├── packages/
│   └── shared/     Enums + TS interfaces shared across web/mobile (and,
│                    conceptually, the backend — kept in manual sync today)
├── docs/           This folder
└── docker-compose.yml
```

npm workspaces tie the JS/TS packages together; `apps/mobile` uses Expo/Metro
so it manages its own native tooling outside the Node build pipeline.

## Backend module map

```
AppModule
├── PrismaModule         (@Global) — one PrismaClient instance, injected everywhere
├── AuthModule           staff JWT login, customer OTP login, refresh/logout
├── UsersModule          Super Admin manages staff accounts
├── CustomersModule      ownership scoping, transfer between sales executives
├── ProductsModule       categories + catalog (stock-detail masked for CUSTOMER role)
├── InventoryModule      warehouses, stock in/out/adjust/transfer, reservation ledger
├── OrdersModule         creation, workflow transitions, role-scoped queries
├── DispatchModule       packing → ready → dispatch → delivered, challan/slip PDFs
├── DocumentsModule      file storage abstraction (local disk / S3) + uploads
├── GpsModule            duty start/end, live ping trail, customer visits
├── WhatsappModule       provider-agnostic notification dispatch (mock/cloud)
├── ReportsModule        dashboards, named reports, Excel export
├── SearchModule         global search fanning out across scoped modules
├── AuditLogModule       read access to the AuditLog table (Super Admin only)
└── HealthModule         /health (liveness) + /health/ready (DB check) — public, for load balancers
```

Cross-module dependencies are deliberately shallow and one-directional where
possible: `DispatchModule` depends on `OrdersModule` + `InventoryModule` +
`WhatsappModule` + `DocumentsModule`, but nothing depends back on `Dispatch`.
`ReportsModule` and `SearchModule` depend on `OrdersModule`/`CustomersModule`
only to reuse their `scopeWhere()` helpers — the single definition of "what can
this role see" per entity.

### Global cross-cutting concerns (`src/common/`)

- **Guards**: `JwtAuthGuard` (validates the bearer token, honors `@Public()`),
  `RolesGuard` (checks `@Roles(...)` metadata against `req.user.role`).
  Both are registered globally via `APP_GUARD` in `AppModule` — every route is
  authenticated and role-checked by default; you opt out with `@Public()`, not in.
- **Interceptors**: `TransformInterceptor` wraps every JSON response in
  `{success, data}` (passing `StreamableFile` responses through untouched for
  binary downloads); `AuditInterceptor` writes an `AuditLog` row for any handler
  annotated `@Audit(action, entityType)`, best-effort (never fails the request).
- **Filters**: `HttpExceptionFilter` normalizes all errors (including raw
  Prisma constraint violations) into one consistent error envelope.

### Authentication model

Two principal types share one JWT shape (`{sub, role, type: 'staff'|'customer'}`)
and one `AuthUser` shape after `JwtStrategy.validate()`, so every downstream
guard/decorator/service works identically regardless of whether the caller is
a `User` row or a `Customer` row — `@CurrentUser()` and `@Roles(Role.CUSTOMER, ...)`
just work. Staff authenticate with email+password; customers authenticate with
a WhatsApp/SMS-delivered OTP (never a password) — see `AuthService`.

### Order → Dispatch → Inventory interaction

This is the core workflow and the trickiest cross-module interaction:

1. `OrdersService.create()` snapshots `Product.unitPrice` into each `OrderItem`
   (price changes later never retroactively change an existing order).
2. `OrdersService.approve()` calls `InventoryService.reserveStockForOrder()`,
   which allocates `reservedStock` across one or more warehouses (most-stocked
   first) and records a `RESERVED` `StockMovement` per allocation — or throws
   if availability is insufficient anywhere.
3. `DispatchService.dispatchOrder()` calls `InventoryService.fulfillReservedStock()`,
   which turns each `RESERVED` movement into a real `STOCK_OUT`
   (decrementing both `currentStock` and `reservedStock`).
4. `OrdersService.cancel()` calls `InventoryService.releaseReservedStock()` if
   the order had already been approved, reverting the reservation via `RELEASED`
   movements.

Every one of those calls also fires a `WhatsappService.notifyOrderEvent()` —
notification sending never blocks or fails the underlying state transition
(failures are caught and recorded as `WhatsappNotification.status = FAILED`,
resendable by an Admin).

## A gotcha worth documenting: list-endpoint query DTOs

Every paginated list endpoint validates its query string with a DTO via
`ValidationPipe({ whitelist: true, forbidNonWhitelisted: true })` (set
globally in `main.ts`). If a controller method mixes a whole-object
`@Query() query: PaginationDto` with *additional* individual
`@Query('someFilter')` params, Nest still validates the **entire** raw query
string against `PaginationDto` for that first parameter — and rejects the
request the moment `someFilter` is actually present, because `PaginationDto`
doesn't declare it and `forbidNonWhitelisted` is on. This shipped once (it
silently broke the web dashboard's order-status filter chips) before being
caught by the Playwright e2e suite and a live `curl` sweep of every
filtered endpoint.

**The fix, and the pattern to follow for any new filtered list endpoint:**
give the route its own DTO extending `PaginationDto` with the extra fields
declared and validated (see `orders/dto/list-orders.dto.ts`,
`customers/dto/list-customers.dto.ts`, etc.), and read every field — including
`page`/`limit`/`search` — off that single validated object. Never split a
list endpoint's query params across `@Query() query: PaginationDto` plus
separate `@Query('x')` decorators on the same handler.

## Frontend architecture (`apps/web`)

Next.js App Router, two route groups sharing one auth/token layer:
`/dashboard/*` (staff, role-gated navigation) and `/portal/*` (customer OTP
self-service). See `apps/web/README.md` (generated alongside the app) for the
page-by-page breakdown.

## Mobile architecture (`apps/mobile`)

Expo/React Native, single-role app (Sales Executive) covering duty/GPS
tracking, assigned-customer visits, and order creation/tracking. See
`apps/mobile/README.md` for specifics.

## Extending the system

Adding a new module (e.g. "Invoicing" later) means:

1. Add its tables to `prisma/schema.prisma`, run a migration.
2. Create `src/invoicing/{invoicing.module,service,controller}.ts` following
   the existing pattern — inject `PrismaService` directly, reuse
   `scopeWhere()`-style helpers from whichever module owns the customer/order
   relationship if the new module needs row-level scoping.
3. Import it into `AppModule`. Nothing else needs to change — existing
   modules are unaware of it unless you explicitly import it into them.

This is the concrete meaning of "replaceable without affecting the rest of the
system" for this codebase: modules communicate through injected services'
public methods, not shared mutable state, and row-level authorization logic
lives in exactly one place per entity.
