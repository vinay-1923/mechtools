// Mirrors apps/backend/prisma/schema.prisma (also mirrored in
// packages/shared/src/enums.ts). Duplicated here rather than importing
// @mechtools/shared to avoid fighting Metro's monorepo module resolution —
// see README.md for the tradeoff notes.

export enum Role {
  SUPER_ADMIN = 'SUPER_ADMIN',
  ADMIN = 'ADMIN',
  SALES_EXECUTIVE = 'SALES_EXECUTIVE',
  STORE_MANAGER = 'STORE_MANAGER',
  CUSTOMER = 'CUSTOMER',
}

export enum OrderStatus {
  PENDING_APPROVAL = 'PENDING_APPROVAL',
  APPROVED = 'APPROVED',
  PACKING = 'PACKING',
  READY_FOR_DISPATCH = 'READY_FOR_DISPATCH',
  DISPATCHED = 'DISPATCHED',
  DELIVERED = 'DELIVERED',
  CANCELLED = 'CANCELLED',
  DELAYED = 'DELAYED',
}

export enum OrderSource {
  CUSTOMER = 'CUSTOMER',
  SALES_EXECUTIVE = 'SALES_EXECUTIVE',
}

export enum DocumentType {
  DELIVERY_CHALLAN = 'DELIVERY_CHALLAN',
  PACKING_SLIP = 'PACKING_SLIP',
  CUSTOMER_PO = 'CUSTOMER_PO',
  VISIT_PHOTO = 'VISIT_PHOTO',
  DISPATCH_PHOTO = 'DISPATCH_PHOTO',
}

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  [OrderStatus.PENDING_APPROVAL]: 'Pending Approval',
  [OrderStatus.APPROVED]: 'Approved',
  [OrderStatus.PACKING]: 'Packing',
  [OrderStatus.READY_FOR_DISPATCH]: 'Ready For Dispatch',
  [OrderStatus.DISPATCHED]: 'Dispatched',
  [OrderStatus.DELIVERED]: 'Delivered',
  [OrderStatus.CANCELLED]: 'Cancelled',
  [OrderStatus.DELAYED]: 'Delayed',
};

export const ORDER_STATUS_FILTERS: OrderStatus[] = [
  OrderStatus.PENDING_APPROVAL,
  OrderStatus.APPROVED,
  OrderStatus.PACKING,
  OrderStatus.READY_FOR_DISPATCH,
  OrderStatus.DISPATCHED,
  OrderStatus.DELIVERED,
  OrderStatus.DELAYED,
  OrderStatus.CANCELLED,
];
