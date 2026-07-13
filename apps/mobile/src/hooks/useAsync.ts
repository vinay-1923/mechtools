import { useCallback, useEffect, useRef, useState } from 'react';
import { ApiError } from '../api/client';

interface UseAsyncState<T> {
  data: T | null;
  isLoading: boolean;
  isRefreshing: boolean;
  error: string | null;
  reload: () => Promise<void>;
  refresh: () => Promise<void>;
  setData: React.Dispatch<React.SetStateAction<T | null>>;
}

function messageFor(err: unknown): string {
  if (err instanceof ApiError) return err.message;
  if (err instanceof Error) return err.message;
  return 'Something went wrong. Please try again.';
}

/**
 * Fetches `fn()` on mount and whenever `deps` change. Distinguishes an
 * initial/blocking load from a pull-to-refresh so screens can show a
 * skeleton the first time and a lightweight spinner afterwards.
 */
export function useAsync<T>(fn: () => Promise<T>, deps: React.DependencyList = []): UseAsyncState<T> {
  const [data, setData] = useState<T | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fnRef = useRef(fn);
  fnRef.current = fn;

  const run = useCallback(async (mode: 'load' | 'refresh') => {
    if (mode === 'load') setIsLoading(true);
    else setIsRefreshing(true);
    setError(null);
    try {
      const result = await fnRef.current();
      setData(result);
    } catch (e) {
      setError(messageFor(e));
    } finally {
      if (mode === 'load') setIsLoading(false);
      else setIsRefreshing(false);
    }
  }, []);

  useEffect(() => {
    run('load');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  const reload = useCallback(() => run('load'), [run]);
  const refresh = useCallback(() => run('refresh'), [run]);

  return { data, isLoading, isRefreshing, error, reload, refresh, setData };
}
