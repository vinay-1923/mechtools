import { api } from './client';
import { Product, Category, Paginated } from '../types';

export const productsApi = {
  list: (params: { page?: number; limit?: number; search?: string; categoryId?: string }) =>
    api.get<Paginated<Product>>('/products', params),
  categories: () => api.get<Category[]>('/products/categories'),
};
