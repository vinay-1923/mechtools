# MECHTOOLS — Entity Relationship Diagram

Generated from `apps/backend/prisma/schema.prisma` (the single source of truth —
regenerate this diagram manually if the schema changes materially).

```mermaid
erDiagram
    USER ||--o{ CUSTOMER : "assigned to (salesExecutive)"
    USER ||--o{ CUSTOMER : "created"
    USER ||--o{ ORDER : "sales executive on"
    USER ||--o{ ORDER : "approved"
    USER ||--o{ ORDER_STATUS_HISTORY : "changed"
    USER ||--o{ VISIT : "made"
    USER ||--o{ DUTY_LOG : "logged"
    USER ||--o{ GPS_PING : "recorded"
    USER ||--o{ STOCK_MOVEMENT : "performed"
    USER ||--o{ DISPATCH : "packed"
    USER ||--o{ DOCUMENT : "uploaded"
    USER ||--o{ AUDIT_LOG : "acted"
    USER ||--o{ REFRESH_TOKEN : "owns"
    USER ||--o{ CUSTOMER_TRANSFER : "from/to/initiated"

    CUSTOMER ||--o{ ORDER : "places"
    CUSTOMER ||--o{ VISIT : "visited by"
    CUSTOMER ||--o{ CUSTOMER_OTP : "logs in via"
    CUSTOMER ||--o{ DOCUMENT : "has"
    CUSTOMER ||--o{ WHATSAPP_NOTIFICATION : "receives"
    CUSTOMER ||--o{ CUSTOMER_TRANSFER : "reassigned"

    CATEGORY ||--o{ CATEGORY : "parent/children"
    CATEGORY ||--o{ PRODUCT : "groups"
    PRODUCT ||--o{ STOCK_ITEM : "stocked as"
    PRODUCT ||--o{ ORDER_ITEM : "ordered as"
    WAREHOUSE ||--o{ STOCK_ITEM : "holds"
    STOCK_ITEM ||--o{ STOCK_MOVEMENT : "history"

    ORDER ||--o{ ORDER_ITEM : "contains"
    ORDER ||--o{ ORDER_STATUS_HISTORY : "audit trail"
    ORDER ||--o| DISPATCH : "fulfilled by"
    ORDER ||--o{ STOCK_MOVEMENT : "reserves/consumes"
    ORDER ||--o{ DOCUMENT : "challan/PO/etc"
    ORDER ||--o{ WHATSAPP_NOTIFICATION : "triggers"

    VISIT ||--o{ DOCUMENT : "photos"

    USER {
        uuid id PK
        string name
        string email UK
        string phone UK
        string passwordHash
        Role role
        boolean isActive
    }

    CUSTOMER {
        uuid id PK
        string customerCode UK
        string name
        string companyName
        string phone UK
        string internalRemarks "staff-only, never exposed to customer endpoints"
        uuid salesExecutiveId FK
        uuid createdById FK
        boolean isActive
    }

    CUSTOMER_OTP {
        uuid id PK
        uuid customerId FK
        string phone
        string otpHash
        datetime expiresAt
        boolean consumed
        int attempts
    }

    CUSTOMER_TRANSFER {
        uuid id PK
        uuid customerId FK
        uuid fromUserId FK
        uuid toUserId FK
        uuid initiatedById FK
        string reason
    }

    CATEGORY {
        uuid id PK
        string name
        uuid parentId FK
    }

    PRODUCT {
        uuid id PK
        string sku UK
        string barcode UK
        string name
        string[] images
        json specifications
        decimal unitPrice
        uuid categoryId FK
        boolean isActive
    }

    WAREHOUSE {
        uuid id PK
        string name
        string location
    }

    STOCK_ITEM {
        uuid id PK
        uuid productId FK
        uuid warehouseId FK
        int currentStock
        int reservedStock "availableStock = currentStock - reservedStock"
        int lowStockThreshold
    }

    STOCK_MOVEMENT {
        uuid id PK
        uuid stockItemId FK
        StockMovementType type "STOCK_IN | STOCK_OUT | ADJUSTMENT | TRANSFER_IN | TRANSFER_OUT | RESERVED | RELEASED"
        int quantity
        uuid referenceOrderId FK
        uuid performedById FK
    }

    ORDER {
        uuid id PK
        string orderNumber UK
        uuid customerId FK
        uuid salesExecutiveId FK
        string createdById "Customer.id or User.id — see `source`"
        OrderSource source "CUSTOMER | SALES_EXECUTIVE"
        OrderStatus status "PENDING_APPROVAL..DELIVERED, CANCELLED, DELAYED"
        uuid approvedById FK
        datetime expectedDispatchDate
        string delayReason
        int dispatchPriority
        decimal subtotal
    }

    ORDER_ITEM {
        uuid id PK
        uuid orderId FK
        uuid productId FK
        int quantity
        decimal unitPrice "snapshot at order time"
        decimal total
    }

    ORDER_STATUS_HISTORY {
        uuid id PK
        uuid orderId FK
        OrderStatus status
        uuid changedById FK
        string note
    }

    DISPATCH {
        uuid id PK
        uuid orderId FK UK
        uuid packedById FK
        string challanNumber UK
        string courier
        string transportName
        string vehicleNumber
        string driverName
        string trackingNumber
        string[] dispatchPhotos
        datetime dispatchDate
        datetime deliveredAt
    }

    DOCUMENT {
        uuid id PK
        DocumentType type "DELIVERY_CHALLAN | PACKING_SLIP | CUSTOMER_PO | VISIT_PHOTO | DISPATCH_PHOTO"
        string url
        uuid relatedOrderId FK
        uuid relatedCustomerId FK
        uuid relatedVisitId FK
        uuid uploadedById FK
    }

    DUTY_LOG {
        uuid id PK
        uuid salesExecutiveId FK
        datetime startAt
        float startLat
        float startLng
        datetime endAt
        float endLat
        float endLng
        float distanceMeters
    }

    GPS_PING {
        uuid id PK
        uuid salesExecutiveId FK
        float lat
        float lng
        datetime recordedAt
    }

    VISIT {
        uuid id PK
        uuid salesExecutiveId FK
        uuid customerId FK
        datetime checkInAt
        float checkInLat
        float checkInLng
        datetime checkOutAt
        float checkOutLat
        float checkOutLng
        string notes
    }

    WHATSAPP_NOTIFICATION {
        uuid id PK
        uuid orderId FK
        uuid customerId FK
        string phone
        WhatsappEventType eventType
        WhatsappStatus status "PENDING | SENT | FAILED"
    }

    AUDIT_LOG {
        uuid id PK
        uuid userId FK
        string action
        string entityType
        string entityId
        json oldValue
        json newValue
    }

    REFRESH_TOKEN {
        uuid id PK
        uuid userId FK
        string tokenHash
        datetime expiresAt
        boolean revoked
    }
```

## Notes on deliberate design choices

- **`Order.createdById` is not a foreign key.** Orders can be created by either a
  `Customer` or a `User` (Sales Executive) — two different tables. `source` tells
  you which table `createdById` points into. This is enforced at the application
  layer (`OrdersService`), not the database layer.
- **Stock reservation is a first-class ledger, not a mutable counter alone.**
  Every reservation/release/fulfillment writes a `StockMovement` row
  (`RESERVED` / `RELEASED` / `STOCK_OUT`) tagged with `referenceOrderId`, so the
  full lifecycle of "why is this stock reserved" is always reconstructable —
  `StockItem.reservedStock` is a cache of that ledger, never the source of truth.
- **`Customer.internalRemarks`** is staff-only by convention in the service layer
  (never selected/returned on any customer-facing endpoint) — there is no
  database-level enforcement of this, so any new customer-facing endpoint must
  explicitly exclude it.
