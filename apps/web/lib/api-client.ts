'use client';

// Thin fetch wrapper around the MECHTOOLS API.
// - Attaches `Authorization: Bearer <accessToken>` to every authenticated call.
// - On a 401, attempts a single refresh-and-retry using the stored refresh token.
// - Unwraps the API's `{ success, data }` envelope and throws ApiError on failure.

export const API_URL =
  process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, '') || 'http://localhost:4000/api/v1';

// Origin without the /api/v1 suffix — used to build absolute URLs for
// statically-served files (e.g. /uploads/xyz.pdf) returned by the API.
export const API_ORIGIN = API_URL.replace(/\/api\/v1\/?$/, '');

export function absoluteFileUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  if (/^https?:\/\//i.test(url)) return url;
  return `${API_ORIGIN}${url.startsWith('/') ? '' : '/'}${url}`;
}

const ACCESS_KEY = 'mechtools.accessToken';
const REFRESH_KEY = 'mechtools.refreshToken';

let accessToken: string | null = null;
let refreshToken: string | null = null;
let tokensLoaded = false;
let unauthorizedHandler: (() => void) | null = null;

function ensureLoaded() {
  if (tokensLoaded || typeof window === 'undefined') return;
  accessToken = window.localStorage.getItem(ACCESS_KEY);
  refreshToken = window.localStorage.getItem(REFRESH_KEY);
  tokensLoaded = true;
}

export function setTokens(tokens: { accessToken: string; refreshToken: string } | null) {
  tokensLoaded = true;
  accessToken = tokens?.accessToken ?? null;
  refreshToken = tokens?.refreshToken ?? null;
  if (typeof window === 'undefined') return;
  if (tokens) {
    window.localStorage.setItem(ACCESS_KEY, tokens.accessToken);
    window.localStorage.setItem(REFRESH_KEY, tokens.refreshToken);
  } else {
    window.localStorage.removeItem(ACCESS_KEY);
    window.localStorage.removeItem(REFRESH_KEY);
  }
}

export function getAccessToken(): string | null {
  ensureLoaded();
  return accessToken;
}

export function getRefreshToken(): string | null {
  ensureLoaded();
  return refreshToken;
}

/** Registered once by AuthProvider; called when a refresh attempt fails so we can bounce to login. */
export function onUnauthorized(handler: (() => void) | null) {
  unauthorizedHandler = handler;
}

export class ApiError extends Error {
  statusCode: number;
  constructor(message: string, statusCode: number) {
    super(message);
    this.name = 'ApiError';
    this.statusCode = statusCode;
  }
}

let refreshPromise: Promise<string | null> | null = null;

async function refreshTokens(): Promise<string | null> {
  ensureLoaded();
  if (!refreshToken) return null;
  if (!refreshPromise) {
    refreshPromise = (async () => {
      try {
        const res = await fetch(`${API_URL}/auth/refresh`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ refreshToken }),
        });
        if (!res.ok) {
          setTokens(null);
          return null;
        }
        const json = await res.json();
        const data = json?.data;
        if (!data?.accessToken) {
          setTokens(null);
          return null;
        }
        setTokens({ accessToken: data.accessToken, refreshToken: data.refreshToken });
        return data.accessToken as string;
      } catch {
        setTokens(null);
        return null;
      } finally {
        refreshPromise = null;
      }
    })();
  }
  return refreshPromise;
}

interface RequestOptions extends Omit<RequestInit, 'body'> {
  auth?: boolean;
  body?: unknown;
  params?: Record<string, string | number | boolean | undefined | null>;
}

function buildQuery(params?: RequestOptions['params']): string {
  if (!params) return '';
  const entries = Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== '');
  if (entries.length === 0) return '';
  const qs = new URLSearchParams();
  for (const [k, v] of entries) qs.set(k, String(v));
  return `?${qs.toString()}`;
}

async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  ensureLoaded();
  const { auth = true, body, params, headers, ...rest } = options;
  const query = buildQuery(params);
  const isFormData = typeof FormData !== 'undefined' && body instanceof FormData;

  const doFetch = async (token: string | null) => {
    const finalHeaders: Record<string, string> = { ...(headers as Record<string, string>) };
    if (!isFormData && body !== undefined) {
      finalHeaders['Content-Type'] = 'application/json';
    }
    if (auth && token) {
      finalHeaders['Authorization'] = `Bearer ${token}`;
    }
    return fetch(`${API_URL}${path}${query}`, {
      ...rest,
      headers: finalHeaders,
      body: isFormData ? (body as FormData) : body !== undefined ? JSON.stringify(body) : undefined,
    });
  };

  let res = await doFetch(accessToken);

  if (res.status === 401 && auth) {
    const newToken = await refreshTokens();
    if (newToken) {
      res = await doFetch(newToken);
    } else {
      unauthorizedHandler?.();
      throw new ApiError('Session expired. Please log in again.', 401);
    }
  }

  if (res.status === 204) return undefined as T;

  const text = await res.text();
  let json: any = null;
  if (text) {
    try {
      json = JSON.parse(text);
    } catch {
      json = null;
    }
  }

  if (!res.ok || (json && json.success === false)) {
    const rawMessage = json?.message ?? res.statusText ?? 'Request failed';
    const message = Array.isArray(rawMessage) ? rawMessage.join(', ') : rawMessage;
    throw new ApiError(message, res.status);
  }

  if (json && typeof json === 'object' && 'data' in json && 'success' in json) {
    return json.data as T;
  }
  return json as T;
}

export const api = {
  get: <T>(path: string, params?: RequestOptions['params']) =>
    request<T>(path, { method: 'GET', params }),
  post: <T>(path: string, body?: unknown, options: RequestOptions = {}) =>
    request<T>(path, { method: 'POST', body, ...options }),
  patch: <T>(path: string, body?: unknown, options: RequestOptions = {}) =>
    request<T>(path, { method: 'PATCH', body, ...options }),
  put: <T>(path: string, body?: unknown, options: RequestOptions = {}) =>
    request<T>(path, { method: 'PUT', body, ...options }),
  delete: <T>(path: string, options: RequestOptions = {}) =>
    request<T>(path, { method: 'DELETE', ...options }),
};

/** Downloads a binary endpoint (e.g. Excel export) as a file, with auth + refresh-on-401. */
export async function downloadFile(
  path: string,
  filename: string,
  params?: RequestOptions['params'],
): Promise<void> {
  ensureLoaded();
  const query = buildQuery(params);

  const doFetch = async (token: string | null) =>
    fetch(`${API_URL}${path}${query}`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });

  let res = await doFetch(accessToken);
  if (res.status === 401) {
    const newToken = await refreshTokens();
    if (newToken) {
      res = await doFetch(newToken);
    } else {
      unauthorizedHandler?.();
      throw new ApiError('Session expired. Please log in again.', 401);
    }
  }
  if (!res.ok) {
    throw new ApiError('Failed to download file', res.status);
  }
  const blob = await res.blob();
  const url = window.URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.URL.revokeObjectURL(url);
}
