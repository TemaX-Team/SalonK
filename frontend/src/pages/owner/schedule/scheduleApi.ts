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
  const response = await fetch(`${API_BASE}${endpoint}`, {
    method: 'GET',
    headers: {
      Accept: 'application/json',
    },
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
