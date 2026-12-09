
import { apiClient } from '@/shared/api/apiClient';

import type {
  AppointmentDetails,
  ScheduleResponse,
  ScheduleView,
} from './scheduleTypes';

/**
 * Retrieves the Owner's appointment schedule.
 *
 * GET /api/v1/schedule?date=YYYY-MM-DD&view=day|week
 */
export function getSchedule(
  date: string,
  view: ScheduleView,
  signal?: AbortSignal,
): Promise<ScheduleResponse> {
  const query = new URLSearchParams({
    date,
    view,
  });

  return apiClient.get<ScheduleResponse>(
    `/api/v1/schedule?${query.toString()}`,
    { signal },
  );
}

/**
 * Retrieves details for a specific appointment.
 *
 * GET /api/v1/schedule/appointments/{appointmentId}
 */
export function getAppointmentDetails(
  appointmentId: string,
  signal?: AbortSignal,
): Promise<AppointmentDetails> {
  return apiClient.get<AppointmentDetails>(
    `/api/v1/schedule/appointments/${encodeURIComponent(appointmentId)}`,
    { signal },
  );
}
