import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { gpsApi } from '../api/gps';
import { DutyLog } from '../types';
import { getCurrentPoint } from '../utils/location';
import { useAuth } from './AuthContext';

const PING_INTERVAL_MS = 60_000;

interface DutyContextValue {
  activeDuty: DutyLog | null;
  isLoadingStatus: boolean;
  isToggling: boolean;
  error: string | null;
  refreshStatus: () => Promise<void>;
  startDuty: () => Promise<void>;
  endDuty: () => Promise<void>;
}

const DutyContext = createContext<DutyContextValue | undefined>(undefined);

export function DutyProvider({ children }: { children: React.ReactNode }) {
  const { isAuthenticated } = useAuth();
  const [activeDuty, setActiveDuty] = useState<DutyLog | null>(null);
  const [isLoadingStatus, setIsLoadingStatus] = useState(true);
  const [isToggling, setIsToggling] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const pingTimer = useRef<ReturnType<typeof setInterval> | null>(null);

  const stopPinging = useCallback(() => {
    if (pingTimer.current) {
      clearInterval(pingTimer.current);
      pingTimer.current = null;
    }
  }, []);

  const startPinging = useCallback(() => {
    stopPinging();
    pingTimer.current = setInterval(async () => {
      try {
        const point = await getCurrentPoint();
        await gpsApi.ping(point);
      } catch {
        // Silent — a single missed ping shouldn't interrupt the field rep.
      }
    }, PING_INTERVAL_MS);
  }, [stopPinging]);

  const refreshStatus = useCallback(async () => {
    if (!isAuthenticated) return;
    setIsLoadingStatus(true);
    try {
      const page = await gpsApi.dutyHistory({ page: 1, limit: 1 });
      const latest = page.items[0];
      const open = latest && !latest.endAt ? latest : null;
      setActiveDuty(open);
      if (open) startPinging();
      else stopPinging();
    } catch {
      // Leave previous state — the dashboard shows its own error affordance.
    } finally {
      setIsLoadingStatus(false);
    }
  }, [isAuthenticated, startPinging, stopPinging]);

  useEffect(() => {
    if (isAuthenticated) {
      refreshStatus();
    } else {
      setActiveDuty(null);
      stopPinging();
      setIsLoadingStatus(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAuthenticated]);

  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      // Resuming from background while on duty: send a fresh ping right away.
      if (state === 'active' && activeDuty) {
        gpsApi.ping({ lat: activeDuty.startLat, lng: activeDuty.startLng }).catch(() => {});
      }
    });
    return () => sub.remove();
  }, [activeDuty]);

  useEffect(() => stopPinging, [stopPinging]);

  const startDuty = useCallback(async () => {
    setError(null);
    setIsToggling(true);
    try {
      const point = await getCurrentPoint();
      const duty = await gpsApi.startDuty(point);
      setActiveDuty(duty);
      startPinging();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not start duty');
      throw e;
    } finally {
      setIsToggling(false);
    }
  }, [startPinging]);

  const endDuty = useCallback(async (): Promise<void> => {
    setError(null);
    setIsToggling(true);
    try {
      const point = await getCurrentPoint();
      await gpsApi.endDuty(point);
      setActiveDuty(null);
      stopPinging();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not end duty');
      throw e;
    } finally {
      setIsToggling(false);
    }
  }, [stopPinging]);

  const value = useMemo<DutyContextValue>(
    () => ({
      activeDuty,
      isLoadingStatus,
      isToggling,
      error,
      refreshStatus,
      startDuty,
      endDuty,
    }),
    [activeDuty, isLoadingStatus, isToggling, error, refreshStatus, startDuty, endDuty],
  );

  return <DutyContext.Provider value={value}>{children}</DutyContext.Provider>;
}

export function useDuty() {
  const ctx = useContext(DutyContext);
  if (!ctx) throw new Error('useDuty must be used within a DutyProvider');
  return ctx;
}
