// Mirrors the Prisma enums in apps/backend/prisma/schema.prisma.
// Keep these two in sync manually — shared has no runtime dependency on Prisma
// so it can be imported from the browser (web) and React Native (mobile).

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

export enum StockMovementType {
  STOCK_IN = 'STOCK_IN',
  STOCK_OUT = 'STOCK_OUT',
  ADJUSTMENT = 'ADJUSTMENT',
  TRANSFER_IN = 'TRANSFER_IN',
  TRANSFER_OUT = 'TRANSFER_OUT',
  RESERVED = 'RESERVED',
  RELEASED = 'RELEASED',
}

export enum DocumentType {
  DELIVERY_CHALLAN = 'DELIVERY_CHALLAN',
  PACKING_SLIP = 'PACKING_SLIP',
  CUSTOMER_PO = 'CUSTOMER_PO',
  VISIT_PHOTO = 'VISIT_PHOTO',
  DISPATCH_PHOTO = 'DISPATCH_PHOTO',
}

export enum WhatsappEventType {
  ORDER_RECEIVED = 'ORDER_RECEIVED',
  ORDER_APPROVED = 'ORDER_APPROVED',
  PACKING_STARTED = 'PACKING_STARTED',
  READY_FOR_DISPATCH = 'READY_FOR_DISPATCH',
  DISPATCHED = 'DISPATCHED',
  TRACKING_NUMBER = 'TRACKING_NUMBER',
  DELIVERED = 'DELIVERED',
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

export const ORDER_WORKFLOW: OrderStatus[] = [
  OrderStatus.PENDING_APPROVAL,
  OrderStatus.APPROVED,
  OrderStatus.PACKING,
  OrderStatus.READY_FOR_DISPATCH,
  OrderStatus.DISPATCHED,
  OrderStatus.DELIVERED,
];
