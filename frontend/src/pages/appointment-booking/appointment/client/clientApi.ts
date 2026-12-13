
import {
  apiClient,
  ApiError as HttpApiError,
} from '@/shared/api/apiClient';

import type {
  ClientAppointment,
  ClientScheduleResponse,
  ScheduleView,
} from './clientTypes';

/**
 * Domain-specific error.
 * The code is used to display translated error messages.
 */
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

/**
 * Converts the shared HTTP error into the error format
 * expected by the Client pages.
 */
function translateApiError(error: unknown): never {
  if (error instanceof HttpApiError) {
    let code = 'GENERIC';

    try {
      const body: unknown = JSON.parse(error.responseBody);

      if (
        typeof body === 'object' &&
        body !== null &&
        'code' in body &&
        typeof body.code === 'string'
      ) {
        code = body.code;
      }
    } catch {
      // Keep GENERIC if the response is empty or invalid JSON.
    }

    throw new ApiError(error.status, code);
  }

  // Preserve network errors, aborted requests and unexpected failures.
  throw error;
}

/**
 * All Client requests go through the shared API client.
 */
async function request<T>(
  endpoint: string,
  token: string | null,
  signal?: AbortSignal,
): Promise<T> {
  try {
    return await apiClient.get<T>(endpoint, {
      // An empty string explicitly disables token fallback.
      token: token ?? '',
      signal,
    });
  } catch (error) {
    return translateApiError(error);
  }
}

/**
 * GET /api/v1/clients/me/appointments
 */
export function getMyAppointments(
  token: string | null,
  signal?: AbortSignal,
): Promise<ClientAppointment[]> {
  return request<ClientAppointment[]>(
    '/api/v1/clients/me/appointments',
    token,
    signal,
  );
}

/**
 * Cache the Client ID per access token.
 */
let cachedClientId: {
  token: string | null;
  clientId: string;
} | null = null;

async function getMyClientId(
  token: string | null,
  signal?: AbortSignal,
): Promise<string> {
  if (cachedClientId?.token === token) {
    return cachedClientId.clientId;
  }

  const profile = await request<{ clientId: string }>(
    '/api/v1/clients/me',
    token,
    signal,
  );

  cachedClientId = {
    token,
    clientId: profile.clientId,
  };

  return profile.clientId;
}

/**
 * GET /api/v1/clients/{clientId}/appointments
 *
 * The client can only retrieve their own schedule.
 * Authorization is enforced by the backend.
 */
export async function getMySchedule(
  date: string,
  view: ScheduleView,
  token: string | null,
  signal?: AbortSignal,
  /** SLK-27: the owner passes the client they book for. */
  forClientId?: string,
): Promise<ClientScheduleResponse> {
  const clientId = forClientId ?? (await getMyClientId(token, signal));

  const query = new URLSearchParams({
    date,
    view,
  });

  return request<ClientScheduleResponse>(
    `/api/v1/clients/${encodeURIComponent(clientId)}/appointments?${query.toString()}`,
    token,
    signal,
  );
}

export interface BookAppointmentRequest {
  serviceIds: string[];
  startTime: string;
  notes?: string;
}

export interface BookedService {
  serviceId: string;
  nameFr: string;
  nameEn: string;
  durationMinutes: number;
  price: number;
}

export interface BookedAppointment {
  appointmentId: string;
  startTime: string;
  endTime: string;
  durationMinutes: number;
  totalPrice: number;
  status: string;
  services: BookedService[];
  notes: string | null;
  confirmationSent: boolean;
}

/**
 * POST /api/v1/clients/{clientId}/appointments (SLK-27 Book appointment).
 * Errors come back as ApiError with the backend code
 * (TIME_UNAVAILABLE, NO_RESOURCE_AVAILABLE, ...).
 */
export async function bookAppointment(
  booking: BookAppointmentRequest,
  token: string | null,
  /** SLK-27: the owner passes the client they book for. */
  forClientId?: string,
): Promise<BookedAppointment> {
  const clientId = forClientId ?? (await getMyClientId(token));

  try {
    return await apiClient.post<BookedAppointment>(
      `/api/v1/clients/${encodeURIComponent(clientId)}/appointments`,
      booking,
      { token: token ?? '' },
    );
  } catch (error) {
    return translateApiError(error);
  }
}

/**
 * GET /api/v1/clients/{clientId}/appointments/bookable-starts (SLK-27):
 * the start times the booking page may offer for these services. The backend
 * applies every booking rule, including a free chair or bed for each service.
 */
export async function getBookableStarts(
  serviceIds: string[],
  date: string,
  view: ScheduleView,
  token: string | null,
  signal?: AbortSignal,
  /** SLK-27: the owner passes the client they book for. */
  forClientId?: string,
): Promise<string[]> {
  const clientId = forClientId ?? (await getMyClientId(token, signal));
  const query = new URLSearchParams({ date, view });
  serviceIds.forEach(id => query.append('serviceIds', id));

  const result = await request<{ startTimes?: string[] }>(
    `/api/v1/clients/${encodeURIComponent(clientId)}/appointments/bookable-starts?${query.toString()}`,
    token,
    signal,
  );

  return result.startTimes ?? [];
}
