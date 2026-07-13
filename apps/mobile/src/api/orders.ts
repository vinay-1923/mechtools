import { api } from './client';
import { Order, CreateOrderInput, Paginated } from '../types';
import { OrderStatus } from '../constants/enums';

export const ordersApi = {
  list: (params: {
    page?: number;
    limit?: number;
    search?: string;
    status?: OrderStatus;
    customerId?: string;
  }) => api.get<Paginated<Order>>('/orders', params),
  get: (id: string) => api.get<Order>(`/orders/${id}`),
  create: (input: CreateOrderInput) => api.post<Order>('/orders', input),
  repeat: (id: string) => api.post<Order>(`/orders/${id}/repeat`),
};
