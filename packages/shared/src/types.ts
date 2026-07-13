import { OrderSource, OrderStatus, Role } from './enums';

export interface ApiResponse<T> {
  success: true;
  data: T;
}

export interface ApiErrorResponse {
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

export interface AuthUserSummary {
  id: string;
  name: string;
  role: Role;
  email?: string;
  phone?: string;
}

export interface TokenPair {
  accessToken: string;
  refreshToken: string;
}

export interface CustomerSummary {
  id: string;
  customerCode: string;
  name: string;
  companyName?: string | null;
  phone: string;
  email?: string | null;
  city?: string | null;
  state?: string | null;
  salesExecutiveId: string;
  isActive: boolean;
}

export interface ProductSummary {
  id: string;
  sku: string;
  barcode?: string | null;
  name: string;
  images: string[];
  unitPrice: string;
  unit: string;
  isActive: boolean;
}

export interface OrderItemSummary {
  id: string;
  productId: string;
  quantity: number;
  unitPrice: string;
  total: string;
}

export interface OrderSummary {
  id: string;
  orderNumber: string;
  customerId: string;
  salesExecutiveId?: string | null;
  source: OrderSource;
  status: OrderStatus;
  subtotal: string;
  expectedDispatchDate?: string | null;
  delayReason?: string | null;
  dispatchPriority: number;
  createdAt: string;
  items: OrderItemSummary[];
}

export interface DispatchSummary {
  id: string;
  orderId: string;
  challanNumber?: string | null;
  courier?: string | null;
  transportName?: string | null;
  vehicleNumber?: string | null;
  driverName?: string | null;
  trackingNumber?: string | null;
  dispatchDate?: string | null;
  deliveredAt?: string | null;
}
