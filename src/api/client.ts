import { Platform } from 'react-native';

import type { ApiEnvelope } from './types';

const DEFAULT_BASE = 'http://localhost:4000';
const REQUEST_TIMEOUT_MS = 12000;

async function fetchWithTimeout(input: string, init: RequestInit): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    return await fetch(input, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

export function getApiBaseUrl(): string {
  const raw = process.env.EXPO_PUBLIC_API_BASE_URL?.trim();
  return (raw && raw.length > 0 ? raw : DEFAULT_BASE).replace(/\/$/, '');
}

const LOCAL_STORAGE_PATH = '/api/v1/storage/local/';

/**
 * Local storage returns `/api/v1/storage/...` URLs (relative, or absolute with the backend's
 * PUBLIC_API_BASE_URL, which goes stale when the dev machine's LAN IP changes). Always serve them
 * from the API base the app is already talking to.
 */
export function resolveMediaUrl(url?: string | null): string | null {
  if (!url) return null;
  const base = getApiBaseUrl();
  const localIdx = url.indexOf(LOCAL_STORAGE_PATH);
  if (localIdx >= 0) return `${base}${url.slice(localIdx)}`;
  if (/^https?:\/\//i.test(url)) return url;
  return url.startsWith('/') ? `${base}${url}` : `${base}/${url}`;
}

export class ApiError extends Error {
  status: number;
  body: unknown;

  constructor(message: string, status: number, body?: unknown) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.body = body;
  }
}

type TokenStore = {
  getAccessToken: () => string | null;
  getRefreshToken: () => string | null;
  setTokens: (access: string, refresh?: string | null) => Promise<void>;
  clearTokens: () => Promise<void>;
};

let tokenStore: TokenStore | null = null;
let refreshPromise: Promise<boolean> | null = null;

export function bindTokenStore(store: TokenStore) {
  tokenStore = store;
}

export function getCurrentAccessToken(): string | null {
  return tokenStore?.getAccessToken() ?? null;
}

function clientHeaders(): Record<string, string> {
  return {
    'Content-Type': 'application/json',
    Accept: 'application/json',
    'X-Client-Channel': 'mobile',
    'X-Client-Platform': Platform.OS === 'ios' ? 'IOS' : Platform.OS === 'android' ? 'ANDROID' : 'OTHER',
  };
}

async function parseJson(res: Response): Promise<unknown> {
  const text = await res.text();
  if (!text) return null;
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

async function tryRefresh(): Promise<boolean> {
  if (!tokenStore) return false;
  const refreshToken = tokenStore.getRefreshToken();
  if (!refreshToken) return false;

  if (!refreshPromise) {
    refreshPromise = (async () => {
      try {
        const res = await fetchWithTimeout(`${getApiBaseUrl()}/api/v1/auth/refresh`, {
          method: 'POST',
          headers: clientHeaders(),
          body: JSON.stringify({ refreshToken }),
        });
        const json = (await parseJson(res)) as ApiEnvelope<{
          accessToken: string;
          refreshToken?: string;
        }> | null;
        if (!res.ok || !json?.data?.accessToken) {
          await tokenStore!.clearTokens();
          return false;
        }
        await tokenStore!.setTokens(json.data.accessToken, json.data.refreshToken ?? refreshToken);
        return true;
      } catch {
        await tokenStore!.clearTokens();
        return false;
      } finally {
        refreshPromise = null;
      }
    })();
  }

  return refreshPromise;
}

export type RequestOptions = {
  method?: string;
  body?: unknown;
  auth?: boolean;
  retryOnUnauthorized?: boolean;
};

export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { method = 'GET', body, auth = true, retryOnUnauthorized = true } = options;
  const headers: Record<string, string> = { ...clientHeaders() };

  if (auth && tokenStore?.getAccessToken()) {
    headers.Authorization = `Bearer ${tokenStore.getAccessToken()}`;
  }

  let res: Response;
  try {
    res = await fetchWithTimeout(`${getApiBaseUrl()}${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError(
      `Cannot reach API at ${getApiBaseUrl()}. Is the Backend running?`,
      0
    );
  }

  if (res.status === 401 && auth && retryOnUnauthorized) {
    const ok = await tryRefresh();
    if (ok) {
      return apiRequest<T>(path, { ...options, retryOnUnauthorized: false });
    }
  }

  const json = (await parseJson(res)) as ApiEnvelope<T> | { message?: string } | null;

  if (!res.ok) {
    const message =
      (json && typeof json === 'object' && 'message' in json && typeof json.message === 'string'
        ? json.message
        : null) || `Request failed (${res.status})`;
    throw new ApiError(message, res.status, json);
  }

  if (json && typeof json === 'object' && 'data' in json) {
    return (json as ApiEnvelope<T>).data;
  }

  return json as T;
}
