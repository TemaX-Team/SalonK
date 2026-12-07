import { getApiAccessToken } from '@/auth/accessToken';
import type {
  AppointmentDetails,
  ScheduleResponse,
  ScheduleView,
} from './scheduleTypes';

const API_BASE = (import.meta.env.VITE_API_BASE_URL || '/api/v1').replace(
  /\/$/,
  ''
);

async function request<T>(endpoint: string, signal?: AbortSignal): Promise<T> {
  const headers: Record<string, string> = {
    Accept: 'application/json',
  };

  // The schedule endpoints are Owner-only, so send the Auth0 token.
  const token = await getApiAccessToken();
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
    throw new Error(`HTTP_${response.status}`);
  }

  return response.json() as Promise<T>;
}

export function getSchedule(
  date: string,
  view: ScheduleView,
  signal?: AbortSignal
): Promise<ScheduleResponse> {
  const query = new URLSearchParams({
    date,
    view,
  });

  return request<ScheduleResponse>(`/schedule?${query.toString()}`, signal);
}

export function getAppointmentDetails(
  appointmentId: string,
  signal?: AbortSignal
): Promise<AppointmentDetails> {
  return request<AppointmentDetails>(
    `/schedule/appointments/${encodeURIComponent(appointmentId)}`,
    signal
  );
}
