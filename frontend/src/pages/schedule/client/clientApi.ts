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

/** The signed-in client's id, remembered per login so it is fetched once. */
let cachedClientId: { token: string | null; clientId: string } | null = null;

async function getMyClientId(
  token: string | null,
  signal?: AbortSignal
): Promise<string> {
  if (cachedClientId?.token === token) {
    return cachedClientId.clientId;
  }

  const profile = await request<{ clientId: string }>('/clients/me', token, signal);
  cachedClientId = { token, clientId: profile.clientId };
  return profile.clientId;
}

/** The salon schedule as the signed-in client sees it: GET clients/{clientId}/appointments. */
export async function getMySchedule(
  date: string,
  view: ScheduleView,
  token: string | null,
  signal?: AbortSignal
): Promise<ClientScheduleResponse> {
  const clientId = await getMyClientId(token, signal);
  const query = new URLSearchParams({ date, view });

  return request<ClientScheduleResponse>(
    `/clients/${encodeURIComponent(clientId)}/appointments?${query.toString()}`,
    token,
    signal
  );
}
