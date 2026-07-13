import { OrderSource, OrderStatus, Role } from '@mechtools/shared';

export interface UserRef {
  id: string;
  name: string;
  email?: string;
}

export interface CustomerRow {
  id: string;
  customerCode: string;
  name: string;
  companyName?: string | null;
  phone: string;
  email?: string | null;
  billingAddress?: string | null;
  shippingAddress?: string | null;
  city?: string | null;
  state?: string | null;
  pincode?: string | null;
  gstNumber?: string | null;
  internalRemarks?: string | null;
  isActive: boolean;
  salesExecutiveId: string;
  salesExecutive?: UserRef | null;
  createdBy?: UserRef | null;
  createdAt?: string;
  _count?: { orders: number; visits?: number };
  documents?: DocumentRow[];
}

export interface CustomerTransfer {
  id: string;
  customerId: string;
  fromUser: UserRef;
  toUser: UserRef;
  initiatedBy: UserRef;
  reason?: string | null;
  createdAt: string;
}

export interface Category {
  id: string;
  name: string;
  parentId?: string | null;
}

export interface ProductRow {
  id: string;
  sku: string;
  barcode?: string | null;
  name: string;
  description?: string | null;
  images: string[];
  specifications?: Record<string, unknown> | null;
  unitPrice: string;
  unit: string;
  isActive: boolean;
  categoryId?: string | null;
  category?: Category | null;
  inStock?: boolean;
  stockSummary?: { currentStock: number; reservedStock: number; availableStock: number };
  stockItems?: {
    id: string;
    warehouseId: string;
    warehouse?: { id: string; name: string };
    currentStock: number;
    reservedStock: number;
    lowStockThreshold: number;
  }[];
}

export interface OrderItemRow {
  id: string;
  productId: string;
  product?: { id: string; name: string; sku: string };
  quantity: number;
  unitPrice: string;
  total: string;
}

export interface DispatchRow {
  id: string;
  orderId: string;
  packedById?: string | null;
  packedAt?: string | null;
  challanNumber?: string | null;
  courier?: string | null;
  transportName?: string | null;
  lrNumber?: string | null;
  vehicleNumber?: string | null;
  driverName?: string | null;
  trackingNumber?: string | null;
  dispatchPhotos: string[];
  dispatchDate?: string | null;
  deliveredAt?: string | null;
}

export interface OrderStatusHistoryRow {
  id: string;
  status: OrderStatus;
  changedBy?: UserRef;
  changedById: string;
  note?: string | null;
  createdAt: string;
}

export interface DocumentRow {
  id: string;
  type: string;
  url: string;
  fileName?: string | null;
  createdAt: string;
}

export interface OrderRow {
  id: string;
  orderNumber: string;
  customerId: string;
  customer?: { id: string; name: string; companyName?: string | null; phone: string };
  salesExecutiveId?: string | null;
  salesExecutive?: UserRef | null;
  createdById: string;
  source: OrderSource;
  status: OrderStatus;
  approvedById?: string | null;
  approvedAt?: string | null;
  rejectedReason?: string | null;
  expectedDispatchDate?: string | null;
  delayReason?: string | null;
  remarks?: string | null;
  dispatchPriority: number;
  subtotal: string;
  createdAt: string;
  updatedAt: string;
  items: OrderItemRow[];
  statusHistory?: OrderStatusHistoryRow[];
  dispatch?: DispatchRow | null;
  documents?: DocumentRow[];
}

export interface WarehouseRow {
  id: string;
  name: string;
  location?: string | null;
  isActive: boolean;
}

export interface StockItemRow {
  id: string;
  productId: string;
  product?: { id: string; name: string; sku: string; unit: string };
  warehouseId: string;
  warehouse?: { id: string; name: string };
  currentStock: number;
  reservedStock: number;
  lowStockThreshold: number;
}

export interface StockMovementRow {
  id: string;
  stockItemId: string;
  stockItem?: { product?: { name: string; sku: string }; warehouse?: { name: string } };
  type: string;
  quantity: number;
  reason?: string | null;
  referenceOrderId?: string | null;
  performedBy?: UserRef;
  createdAt: string;
}

export interface StaffUserRow {
  id: string;
  name: string;
  email: string;
  phone?: string | null;
  role: Role;
  isActive: boolean;
  lastLoginAt?: string | null;
  createdAt: string;
}

export interface GpsLivePoint {
  salesExecutiveId: string;
  salesExecutive?: UserRef;
  lat: number;
  lng: number;
  recordedAt: string;
}

export interface VisitRow {
  id: string;
  salesExecutiveId: string;
  salesExecutive?: UserRef;
  customerId: string;
  customer?: { id: string; name: string };
  checkInAt: string;
  checkInLat: number;
  checkInLng: number;
  checkOutAt?: string | null;
  checkOutLat?: number | null;
  checkOutLng?: number | null;
  notes?: string | null;
}

export interface WhatsappNotificationRow {
  id: string;
  orderId?: string | null;
  order?: { orderNumber: string } | null;
  customerId?: string | null;
  phone: string;
  eventType: string;
  message: string;
  status: 'PENDING' | 'SENT' | 'FAILED';
  sentAt?: string | null;
  error?: string | null;
  createdAt: string;
}

export interface AuditLogRow {
  id: string;
  userId?: string | null;
  user?: UserRef & { role?: string };
  action: string;
  entityType: string;
  entityId?: string | null;
  ipAddress?: string | null;
  createdAt: string;
}
