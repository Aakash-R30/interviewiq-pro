import axios from 'axios';
import { webEnv } from './env.js';

let csrfTokenMemory: string | null = null;
let wakeListener: ((waking: boolean) => void) | null = null;

export function setCsrfToken(token: string | null): void {
  csrfTokenMemory = token;
}

export function getCsrfToken(): string | null {
  return csrfTokenMemory;
}

export function onServerWakeChange(cb: (waking: boolean) => void): () => void {
  wakeListener = cb;
  return () => {
    wakeListener = null;
  };
}

export const apiClient = axios.create({
  baseURL: webEnv.apiUrl,
  withCredentials: true,
  timeout: 45000,
});

let pendingSlowTimers = 0;

apiClient.interceptors.request.use((config) => {
  const method = (config.method ?? 'get').toUpperCase();
  if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(method) && csrfTokenMemory) {
    config.headers.set('X-CSRF-Token', csrfTokenMemory);
  }

  // Track slow initial cold-start responses (e.g., Render free tier waking up)
  const timer = window.setTimeout(() => {
    pendingSlowTimers += 1;
    wakeListener?.(true);
  }, 2200);
  (config as unknown as { _slowTimer?: number })._slowTimer = timer;
  return config;
});

apiClient.interceptors.response.use(
  (response) => {
    const cfg = response.config as unknown as { _slowTimer?: number };
    if (cfg._slowTimer) {
      window.clearTimeout(cfg._slowTimer);
      pendingSlowTimers = Math.max(0, pendingSlowTimers - 1);
      if (pendingSlowTimers === 0) wakeListener?.(false);
    }
    const headerCsrf = response.headers['x-csrf-token'];
    if (typeof headerCsrf === 'string' && headerCsrf) {
      csrfTokenMemory = headerCsrf;
    }
    const body = response.data as { csrfToken?: string } | undefined;
    if (body && typeof body.csrfToken === 'string') {
      csrfTokenMemory = body.csrfToken;
    }
    return response;
  },
  async (error) => {
    const cfg = error?.config as unknown as {
      _slowTimer?: number;
      _retriedRefresh?: boolean;
      url?: string;
    };
    if (cfg?._slowTimer) {
      window.clearTimeout(cfg._slowTimer);
      pendingSlowTimers = Math.max(0, pendingSlowTimers - 1);
      if (pendingSlowTimers === 0) wakeListener?.(false);
    }

    if (
      error?.response?.status === 401 &&
      cfg &&
      !cfg._retriedRefresh &&
      !cfg.url?.includes('/auth/refresh') &&
      !cfg.url?.includes('/auth/login') &&
      !cfg.url?.includes('/auth/google')
    ) {
      cfg._retriedRefresh = true;
      try {
        await apiClient.post('/api/v1/auth/refresh');
        return apiClient(error.config);
      } catch {
        // Refresh failed; propagate original 401
      }
    }

    return Promise.reject(error);
  },
);

export function extractApiError(err: unknown, fallback = 'Something went wrong'): string {
  if (axios.isAxiosError(err)) {
    const data = err.response?.data as
      { error?: { message?: string }; message?: string } | undefined;
    return data?.error?.message || data?.message || err.message || fallback;
  }
  if (err instanceof Error) return err.message;
  return fallback;
}
