'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Role } from '@mechtools/shared';
import { api, onUnauthorized, setTokens } from './api-client';

export interface SessionUser {
  id: string;
  name: string;
  role: Role;
  email?: string | null;
  phone?: string | null;
  customerCode?: string;
}

interface StaffLoginResponse {
  user: { id: string; name: string; email: string; role: Role };
  accessToken: string;
  refreshToken: string;
}

interface CustomerOtpVerifyResponse {
  customer: { id: string; name: string; phone: string; customerCode: string };
  accessToken: string;
  refreshToken: string;
}

const USER_KEY = 'mechtools.user';

interface AuthContextValue {
  user: SessionUser | null;
  loading: boolean;
  loginStaff: (email: string, password: string) => Promise<SessionUser>;
  requestOtp: (phone: string) => Promise<void>;
  verifyOtp: (phone: string, otp: string) => Promise<SessionUser>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<SessionUser | null>(null);
  const [loading, setLoading] = useState(true);
  const router = useRouter();

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(USER_KEY);
      if (raw) setUser(JSON.parse(raw));
    } catch {
      // ignore corrupt storage
    }
    setLoading(false);
  }, []);

  const persistUser = useCallback((u: SessionUser | null) => {
    setUser(u);
    if (u) {
      window.localStorage.setItem(USER_KEY, JSON.stringify(u));
    } else {
      window.localStorage.removeItem(USER_KEY);
    }
  }, []);

  useEffect(() => {
    onUnauthorized(() => {
      const wasCustomer = user?.role === Role.CUSTOMER;
      persistUser(null);
      setTokens(null);
      router.replace(wasCustomer ? '/portal/login' : '/login');
    });
    return () => onUnauthorized(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, persistUser]);

  const loginStaff = useCallback(
    async (email: string, password: string) => {
      const data = await api.post<StaffLoginResponse>('/auth/staff/login', { email, password }, { auth: false });
      setTokens({ accessToken: data.accessToken, refreshToken: data.refreshToken });
      const sessionUser: SessionUser = { ...data.user };
      persistUser(sessionUser);
      return sessionUser;
    },
    [persistUser],
  );

  const requestOtp = useCallback(async (phone: string) => {
    await api.post('/auth/customer/otp/request', { phone }, { auth: false });
  }, []);

  const verifyOtp = useCallback(
    async (phone: string, otp: string) => {
      const data = await api.post<CustomerOtpVerifyResponse>(
        '/auth/customer/otp/verify',
        { phone, otp },
        { auth: false },
      );
      setTokens({ accessToken: data.accessToken, refreshToken: data.refreshToken });
      const sessionUser: SessionUser = {
        id: data.customer.id,
        name: data.customer.name,
        phone: data.customer.phone,
        customerCode: data.customer.customerCode,
        role: Role.CUSTOMER,
      };
      persistUser(sessionUser);
      return sessionUser;
    },
    [persistUser],
  );

  const logout = useCallback(async () => {
    const refreshToken = window.localStorage.getItem('mechtools.refreshToken');
    try {
      if (refreshToken) await api.post('/auth/logout', { refreshToken });
    } catch {
      // best-effort
    }
    setTokens(null);
    persistUser(null);
    router.replace(user?.role === Role.CUSTOMER ? '/portal/login' : '/login');
  }, [persistUser, router, user]);

  const value = useMemo(
    () => ({ user, loading, loginStaff, requestOtp, verifyOtp, logout }),
    [user, loading, loginStaff, requestOtp, verifyOtp, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}

export const STAFF_ROLES = [Role.SUPER_ADMIN, Role.ADMIN, Role.SALES_EXECUTIVE, Role.STORE_MANAGER];
