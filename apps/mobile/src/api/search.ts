import { api } from './client';
import { Customer, Order } from '../types';

export interface SearchResults {
  customers: Customer[];
  orders: Order[];
}

export const searchApi = {
  query: (q: string) => api.get<SearchResults>('/search', { q }),
};
