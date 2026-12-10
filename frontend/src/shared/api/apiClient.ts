
import { getApiAccessToken } from '@/auth/accessToken';

/**
 * All callers use complete API paths, such as /api/v1/services.
 *
 * VITE_API_BASE_URL may contain only the server origin
 * or the origin followed by /api/v1.
 */
function getApiBaseUrl(): string {
  const configured = (
    import.meta.env.VITE_API_BASE_URL || ''
  ).replace(/\/+$/, '');

  return configured
    .replace(/\/api\/v\d+$/, '')
    .replace(/\/+$/, '');
}

export interface ApiRequestOptions {
  signal?: AbortSignal;
  token?: string;
  headers?: HeadersInit;
}

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly responseBody: string,
  ) {
    super(`HTTP_${status}`);
    this.name = 'ApiError';
  }
}

async function request<T>(
  endpoint: string,
  method: string,
  options: ApiRequestOptions = {},
  body?: unknown,
): Promise<T> {
  if (!endpoint.startsWith('/') || endpoint.startsWith('//')) {
    throw new Error(
      'API endpoint must start with a single /',
    );
  }

  const headers = new Headers(options.headers);

  headers.set('Accept', 'application/json');

  const token =
    options.token ?? await getApiAccessToken();

  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  if (body !== undefined) {
    headers.set('Content-Type', 'application/json');
  }

  const response = await fetch(
    `${getApiBaseUrl()}${endpoint}`,
    {
      method,
      headers,
      signal: options.signal,
      cache: 'no-store',
      body:
        body === undefined
          ? undefined
          : JSON.stringify(body),
    },
  );

  if (!response.ok) {
    throw new ApiError(
      response.status,
      await response.text(),
    );
  }

  if (response.status === 204) {
    return undefined as T;
  }

  return response.json() as Promise<T>;
}

export const apiClient = {
  get<T>(
    endpoint: string,
    options?: ApiRequestOptions,
  ): Promise<T> {
    return request<T>(endpoint, 'GET', options);
  },

  post<T>(
    endpoint: string,
    body?: unknown,
    options?: ApiRequestOptions,
  ): Promise<T> {
    return request<T>(endpoint, 'POST', options, body);
  },

  put<T>(
    endpoint: string,
    body?: unknown,
    options?: ApiRequestOptions,
  ): Promise<T> {
    return request<T>(endpoint, 'PUT', options, body);
  },

  patch<T>(
    endpoint: string,
    body?: unknown,
    options?: ApiRequestOptions,
  ): Promise<T> {
    return request<T>(endpoint, 'PATCH', options, body);
  },

  delete<T>(
    endpoint: string,
    options?: ApiRequestOptions,
  ): Promise<T> {
    return request<T>(endpoint, 'DELETE', options);
  },
};
