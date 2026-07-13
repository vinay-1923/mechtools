import { api } from './client';
import { StaffLoginResponse } from '../types';

export const authApi = {
  staffLogin: (email: string, password: string) =>
    api.post<StaffLoginResponse>('/auth/staff/login', { email, password }),
  logout: (refreshToken: string) => api.post<void>('/auth/logout', { refreshToken }),
};
