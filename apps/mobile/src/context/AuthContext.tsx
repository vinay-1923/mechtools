import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { authApi } from '../api/auth';
import { tokenStore } from '../api/tokenStore';
import { ApiError } from '../api/client';
import { AuthUser } from '../types';

interface AuthContextValue {
  user: AuthUser | null;
  isBootstrapping: boolean;
  isAuthenticated: boolean;
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isBootstrapping, setIsBootstrapping] = useState(true);

  useEffect(() => {
    let mounted = true;
    tokenStore.hydrate().then((session) => {
      if (!mounted) return;
      setUser(session?.user ?? null);
      setIsBootstrapping(false);
    });
    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    return tokenStore.onUnauthorized(() => setUser(null));
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    const result = await authApi.staffLogin(email, password);
    if (result.user.role !== 'SALES_EXECUTIVE') {
      throw new ApiError(
        'This app is for Sales Executives only. Please contact your administrator.',
        403,
        'FORBIDDEN_ROLE',
      );
    }
    await tokenStore.setSession(result);
    setUser(result.user);
  }, []);

  const logout = useCallback(async () => {
    const refreshToken = tokenStore.getRefreshToken();
    try {
      if (refreshToken) await authApi.logout(refreshToken);
    } catch {
      // best-effort; clear local session regardless
    }
    await tokenStore.clear();
    setUser(null);
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({ user, isBootstrapping, isAuthenticated: !!user, login, logout }),
    [user, isBootstrapping, login, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within an AuthProvider');
  return ctx;
}
