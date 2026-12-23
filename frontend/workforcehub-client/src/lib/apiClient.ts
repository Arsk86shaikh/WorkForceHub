import axios, { type AxiosError, type InternalAxiosRequestConfig } from 'axios';
import type { AuthSession } from '../types/auth';

const baseURL =
  import.meta.env.VITE_API_BASE_URL ||
  (import.meta.env.DEV ? 'http://localhost:5111/api' : '/api');

let inMemoryAccessToken: string | null = null;
let onSessionUpdated: ((session: AuthSession | null) => void) | null = null;
let activeRefreshPromise: Promise<string | null> | null = null;

export function setAccessToken(token: string | null) {
  inMemoryAccessToken = token;
}

export function getAccessToken(): string | null {
  return inMemoryAccessToken;
}

export function registerSessionHandler(handler: (session: AuthSession | null) => void) {
  onSessionUpdated = handler;
}

export const apiClient = axios.create({
  baseURL,
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
  },
  timeout: 12000,
});

const AUTH_SKIP_REFRESH_PATHS = [
  '/v1/auth/login',
  '/v1/auth/refresh',
  '/v1/auth/bootstrap-admin',
  '/v1/auth/logout',
  '/v1/auth/setup-status',
  '/health',
];

interface RetryableConfig extends InternalAxiosRequestConfig {
  _retry?: boolean;
}

apiClient.interceptors.request.use((config) => {
  if (inMemoryAccessToken) {
    config.headers.Authorization = `Bearer ${inMemoryAccessToken}`;
  }
  return config;
});

async function refreshAccessTokenOnce(): Promise<string | null> {
  if (!activeRefreshPromise) {
    activeRefreshPromise = (async () => {
      try {
        const { data } = await axios.post<AuthSession>(
          `${baseURL}/v1/auth/refresh`,
          {},
          { withCredentials: true, timeout: 10000 },
        );
        inMemoryAccessToken = data.accessToken;
        onSessionUpdated?.(data);
        return data.accessToken;
      } catch {
        inMemoryAccessToken = null;
        onSessionUpdated?.(null);
        return null;
      } finally {
        activeRefreshPromise = null;
      }
    })();
  }

  return activeRefreshPromise;
}

apiClient.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const original = error.config as RetryableConfig | undefined;
    const url = original?.url ?? '';
    const shouldSkip = AUTH_SKIP_REFRESH_PATHS.some((path) => url.includes(path));

    if (error.response?.status === 401 && original && !original._retry && !shouldSkip) {
      original._retry = true;
      const newToken = await refreshAccessTokenOnce();
      if (newToken) {
        original.headers.Authorization = `Bearer ${newToken}`;
        return apiClient(original);
      }
    }

    return Promise.reject(error);
  },
);
