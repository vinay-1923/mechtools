# MECHTOOLS API Reference

Base URL (dev): `http://localhost:4000/api/v1`
Interactive Swagger UI: `http://localhost:4000/api/docs` (served by the running backend)

## Conventions

- All routes are versioned under `/api/v1`.
- Every **successful** response is wrapped: `{ "success": true, "data": <payload> }`.
  Binary downloads (Excel/PDF) are the exception — the raw file is streamed with
  the appropriate `Content-Type` / `Content-Disposition` headers.
- Every **error** response has the shape:
  ```json
  { "success": false, "statusCode": 400, "error": "Bad Request", "message": "...", "path": "...", "timestamp": "..." }
  ```
- Paginated list endpoints accept `page` (default 1), `limit` (default 20, max 100), `search`,
  and return:
  ```json
  { "items": [...], "meta": { "total": 0, "page": 1, "limit": 20, "totalPages": 1 } }
  ```
- Authenticated routes require `Authorization: Bearer <accessToken>`.
- Roles: `SUPER_ADMIN`, `ADMIN`, `SALES_EXECUTIVE`, `STORE_MANAGER`, `CUSTOMER`.
  Row-level scoping (not just route-level) is enforced in the service layer — e.g. a
  Sales Executive's `GET /customers` only ever returns rows where `salesExecutiveId`
  matches their own user id, regardless of query params.

## Health (`/health`) — public, no rate limit

`GET /health` — liveness, always 200 if the process is up.
`GET /health/ready` — readiness, also pings the database; use this for load
balancer / orchestrator health checks rather than an authenticated endpoint.

## Auth (`/auth`) — all public

Login and OTP endpoints carry a stricter per-IP rate limit than the global
120/min default: `staff/login` and `customer/otp/verify` at 10/min,
`customer/otp/request` at 5/min.

| Method | Path | Body | Notes |
|---|---|---|---|
| POST | `/auth/staff/login` | `{ email, password }` | Returns `{ user, accessToken, refreshToken }` |
| POST | `/auth/customer/otp/request` | `{ phone }` | Customer must already exist (created by staff) |
| POST | `/auth/customer/otp/verify` | `{ phone, otp }` | Returns `{ customer, accessToken, refreshToken }` |
| POST | `/auth/refresh` | `{ refreshToken }` | Rotates refresh token |
| POST | `/auth/logout` | `{ refreshToken }` | Requires auth header |

Access tokens expire in 15 minutes by default, refresh tokens in 7 days
(`JWT_ACCESS_EXPIRES_IN` / `JWT_REFRESH_EXPIRES_IN`).

## Users (`/users`) — Super Admin only

`POST /` create staff · `GET /` list (filter `?role=`) · `GET /sales-executives`
(Admin+) · `GET /:id` · `PATCH /:id` · `PATCH /:id/disable` · `PATCH /:id/enable` ·
`PATCH /:id/reset-password`

## Customers (`/customers`) — Super Admin, Admin, Sales Executive

`POST /` create (Sales Exec always assigned to self; Admin may set `salesExecutiveId`)
`GET /` list, scoped · `GET /:id` · `PATCH /:id` (incl. `internalRemarks`, staff-only field)
`PATCH /:id/transfer` (Admin/Super Admin only) `{ toUserId, reason }`
`GET /:id/transfer-history`

## Products & Categories (`/products`) — read: all roles, write: Admin+

`POST /categories` · `GET /categories` · `POST /` · `GET /` (`?categoryId=`) ·
`GET /:id` · `PATCH /:id`

Customers get a reduced shape (`inStock: boolean`, no `stockSummary`/warehouse detail) —
inventory counts are never exposed to the CUSTOMER role.

## Inventory (`/inventory`) — Super Admin, Admin only

`POST /warehouses` · `GET /warehouses` · `POST /stock-in` · `POST /stock-out` ·
`POST /adjust` · `POST /transfer` · `GET /low-stock` · `GET /history`
(`?productId=&warehouseId=`)

Stock reservation/fulfillment for orders is internal (triggered by the Orders and
Dispatch modules), not called directly by clients.

## Orders (`/orders`)

| Action | Method/Path | Roles |
|---|---|---|
| Create | `POST /orders` `{ customerId?, items:[{productId,quantity}], remarks? }` | Sales Executive, Customer |
| Repeat previous order | `POST /orders/:id/repeat` | Sales Executive, Customer |
| List (scoped) | `GET /orders` (`?status=&customerId=&salesExecutiveId=`) | all |
| Detail | `GET /orders/:id` | all (ownership enforced) |
| Approve | `PATCH /orders/:id/approve` `{ expectedDispatchDate? }` | Super Admin, Admin |
| Reject | `PATCH /orders/:id/reject` `{ reason }` | Super Admin, Admin |
| Cancel | `PATCH /orders/:id/cancel` `{ reason? }` | Super Admin, Admin |
| Delay | `PATCH /orders/:id/delay` `{ delayReason, newExpectedDispatchDate? }` | Super Admin, Admin, Store Manager |
| Set dispatch priority | `PATCH /orders/:id/priority` `{ priority }` | Super Admin, Admin |

Order statuses: `PENDING_APPROVAL → APPROVED → PACKING → READY_FOR_DISPATCH →
DISPATCHED → DELIVERED`, with `CANCELLED` / `DELAYED` as side branches.

Store Managers only ever see orders with status `APPROVED` or later (never
`PENDING_APPROVAL`) — enforced in `OrdersService.scopeWhere`.

## Dispatch (`/orders/:orderId/dispatch`) — Super Admin, Admin, Store Manager (view: + Sales Exec, Customer)

`GET /` · `POST /packing` · `PATCH /ready` · `PATCH /dispatch`
`{ courier?, transportName, lrNumber?, vehicleNumber, driverName, trackingNumber? }` ·
`PATCH /delivered` · `POST /photo` `{ photoUrl }` ·
`POST /documents/challan` (generates & stores a PDF, returns a Document) ·
`POST /documents/packing-slip`

## Documents (`/documents`) — staff only

`POST /upload` (multipart `file` + `type`, one of `CUSTOMER_PO`, `VISIT_PHOTO`,
`DISPATCH_PHOTO`, plus optional `orderId`/`customerId`/`visitId`). Max file
size 15MB; allowed types are JPEG/PNG/WebP/HEIC images, PDF, and Word/Excel
documents — anything else is rejected with 400.

## GPS / Field Sales (`/gps`) — Sales Executive (own data); Admin+ for `/live`

`POST /duty/start` `{ lat, lng }` · `POST /duty/end` `{ lat, lng }` ·
`GET /duty/history` · `POST /ping` `{ lat, lng }` (call every ~30–60s while on duty) ·
`GET /live` (Admin dashboard map: latest ping per on-duty executive) ·
`POST /visits/check-in` `{ customerId, lat, lng, notes? }` ·
`POST /visits/:id/check-out` `{ lat, lng, notes? }` ·
`GET /visits` (`?customerId=&salesExecutiveId=`, Admin can filter, Sales Exec forced to self)

## WhatsApp (`/whatsapp`) — Super Admin, Admin

`GET /notifications` · `POST /notifications/:id/resend`

Delivery is provider-agnostic (`WHATSAPP_PROVIDER=mock|cloud`); in `mock` mode
messages are logged and marked `SENT` without calling any external API — safe for
local dev.

## Reports (`/reports`)

`GET /dashboard` (Super Admin, Admin, Sales Executive — scoped) — pending/delayed/
ready-for-dispatch counts + pending-by-customer/executive/product breakdowns ·
`GET /dispatch` · `GET /sales-executives` · `GET /customers` · `GET /inventory` ·
`GET /daily` (`?date=`) · `GET /monthly` (`?year=&month=`) ·
`GET /export/orders.xlsx` (`?status=`, streams an .xlsx file) ·
`GET /export/orders.pdf` (`?status=`, streams a landscape PDF table, capped at 500 rows)

All except `/dashboard` and `/export` are Super Admin / Admin only.

## Search (`/search?q=`) — Super Admin, Admin, Sales Executive, Store Manager

Fans out across customers, products, orders (by number or tracking number), and
sales executives — each scoped by the caller's role.

## Audit Log (`/audit-log`) — Super Admin only

`GET /` (`?entityType=&userId=`) — every mutating write in the system that carries
`@Audit(action, entityType)` is captured automatically via `AuditInterceptor`.

## Seeded demo accounts (`npm run prisma:seed`)

| Role | Email | Password |
|---|---|---|
| Super Admin | `admin@mechforce.com` | `ChangeMe@123` (or `SEED_SUPER_ADMIN_PASSWORD`) |
| Admin | `ops.admin@mechforce.com` | same |
| Sales Executive | `sales1@mechforce.com` | same |
| Store Manager | `store1@mechforce.com` | same |
| Customer (OTP) | phone `+919876543210` | OTP is printed to the backend log in `mock` WhatsApp mode |
