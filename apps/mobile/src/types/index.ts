import { DocumentType, OrderSource, OrderStatus, Role } from '../constants/enums';

// ---------------------------------------------------------------------------
// Envelope
// ---------------------------------------------------------------------------

export interface ApiSuccess<T> {
  success: true;
  data: T;
}

export interface ApiFailure {
  success: false;
  statusCode: number;
  error: string;
  message: string | string[];
  path: string;
  timestamp: string;
}

export interface Paginated<T> {
  items: T[];
  meta: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}

// ---------------------------------------------------------------------------
// Auth
// ---------------------------------------------------------------------------

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: Role;
}

export interface StaffLoginResponse {
  user: AuthUser;
  accessToken: string;
  refreshToken: string;
}

// ---------------------------------------------------------------------------
// Customers
// ---------------------------------------------------------------------------

export interface Customer {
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
  createdById: string;
  createdAt: string;
  updatedAt: string;
  salesExecutive?: { id: string; name: string; email?: string };
  createdBy?: { id: string; name: string };
  _count?: { orders: number; visits: number };
}

export interface CreateCustomerInput {
  name: string;
  companyName?: string;
  phone: string;
  email?: string;
  billingAddress?: string;
  shippingAddress?: string;
  city?: string;
  state?: string;
  pincode?: string;
  gstNumber?: string;
}

// ---------------------------------------------------------------------------
// Products
// ---------------------------------------------------------------------------

export interface Category {
  id: string;
  name: string;
  parentId?: string | null;
}

export interface Product {
  id: string;
  sku: string;
  barcode?: string | null;
  name: string;
  description?: string | null;
  images: string[];
  unitPrice: string;
  unit: string;
  isActive: boolean;
  categoryId?: string | null;
  category?: Category | null;
  stockSummary?: {
    currentStock: number;
    reservedStock: number;
    availableStock: number;
  };
  inStock?: boolean;
}

// ---------------------------------------------------------------------------
// Orders
// ---------------------------------------------------------------------------

export interface OrderItem {
  id: string;
  productId: string;
  quantity: number;
  unitPrice: string;
  total: string;
  product?: { id: string; name: string; sku: string };
}

export interface OrderStatusHistoryEntry {
  id: string;
  orderId: string;
  status: OrderStatus;
  changedById: string;
  note?: string | null;
  createdAt: string;
}

export interface Dispatch {
  id: string;
  orderId: string;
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

export interface Order {
  id: string;
  orderNumber: string;
  customerId: string;
  salesExecutiveId?: string | null;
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
  items: OrderItem[];
  customer?: { id: string; name: string; companyName?: string | null; phone: string };
  salesExecutive?: { id: string; name: string } | null;
  dispatch?: Dispatch | null;
  statusHistory?: OrderStatusHistoryEntry[];
}

export interface CreateOrderItemInput {
  productId: string;
  quantity: number;
}

export interface CreateOrderInput {
  customerId: string;
  items: CreateOrderItemInput[];
  remarks?: string;
}

// ---------------------------------------------------------------------------
// GPS / Field sales
// ---------------------------------------------------------------------------

export interface DutyLog {
  id: string;
  salesExecutiveId: string;
  startAt: string;
  startLat: number;
  startLng: number;
  endAt?: string | null;
  endLat?: number | null;
  endLng?: number | null;
  distanceMeters?: number | null;
}

export interface VisitDocument {
  id: string;
  type: DocumentType;
  url: string;
  fileName?: string | null;
}

export interface Visit {
  id: string;
  salesExecutiveId: string;
  customerId: string;
  checkInAt: string;
  checkInLat: number;
  checkInLng: number;
  checkOutAt?: string | null;
  checkOutLat?: number | null;
  checkOutLng?: number | null;
  notes?: string | null;
  customer?: { id: string; name: string; companyName?: string | null };
  salesExecutive?: { id: string; name: string };
  documents?: VisitDocument[];
}

// ---------------------------------------------------------------------------
// Reports
// ---------------------------------------------------------------------------

export interface DashboardData {
  counts: {
    pendingApproval: number;
    delayed: number;
    readyForDispatch: number;
  };
  pendingByCustomer: { id: string; count: number; name?: string; companyName?: string | null }[];
  pendingBySalesExecutive: { id: string; count: number; name?: string }[];
  pendingByProduct: { product?: { id: string; name: string; sku: string }; pendingQuantity: number }[];
}

// ---------------------------------------------------------------------------
// Documents
// ---------------------------------------------------------------------------

export interface UploadedDocument {
  id: string;
  type: DocumentType;
  url: string;
  fileName?: string | null;
  relatedOrderId?: string | null;
  relatedCustomerId?: string | null;
  relatedVisitId?: string | null;
  createdAt: string;
}
