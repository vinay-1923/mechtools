import { api } from './client';
import { DashboardData } from '../types';

export const reportsApi = {
  dashboard: () => api.get<DashboardData>('/reports/dashboard'),
};
