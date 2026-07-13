import { api } from './client';
import { Customer, CreateCustomerInput, Paginated } from '../types';

export const customersApi = {
  list: (params: { page?: number; limit?: number; search?: string }) =>
    api.get<Paginated<Customer>>('/customers', params),
  get: (id: string) => api.get<Customer>(`/customers/${id}`),
  create: (input: CreateCustomerInput) => api.post<Customer>('/customers', input),
  update: (id: string, input: Partial<CreateCustomerInput>) =>
    api.patch<Customer>(`/customers/${id}`, input),
};
