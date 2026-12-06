import type {
  ClientAppointment,
  ClientScheduleResponse,
  ScheduleView,
} from './clientTypes';

const API_BASE = (import.meta.env.VITE_API_BASE_URL || '/api/v1').replace(
  /\/$/,
  ''
);

/** Error for non-2xx responses. `code` matches a key in auth.json "errors". */
export class ApiError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(status: number, code: string) {
    super(code);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
  }
}

async function request<T>(
  endpoint: string,
  token: string | null,
  signal?: AbortSignal
): Promise<T> {
  const headers: Record<string, string> = { Accept: 'application/json' };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const response = await fetch(`${API_BASE}${endpoint}`, {
    method: 'GET',
    headers,
    cache: 'no-store',
    signal,
  });

  if (!response.ok) {
    let code = 'GENERIC';
    try {
      const body = (await response.json()) as { code?: unknown };
      if (typeof body.code === 'string') {
        code = body.code;
      }
    } catch {
      // No JSON body; keep the generic code.
    }
    throw new ApiError(response.status, code);
  }

  return response.json() as Promise<T>;
}

export function getMyAppointments(
  token: string | null,
  signal?: AbortSignal
): Promise<ClientAppointment[]> {
  return request<ClientAppointment[]>('/clients/me/appointments', token, signal);
}

export function getMySchedule(
  date: string,
  view: ScheduleView,
  token: string | null,
  signal?: AbortSignal
): Promise<ClientScheduleResponse> {
  const query = new URLSearchParams({ date, view });

  return request<ClientScheduleResponse>(
    `/clients/me/schedule?${query.toString()}`,
    token,
    signal
  );
}
