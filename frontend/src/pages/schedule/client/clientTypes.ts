export interface ClientAppointment {
  appointmentId: string;
  serviceNamesFr: string[];
  serviceNamesEn: string[];
  startTime: string;
  endTime: string;
  status: string;
}

export type ScheduleView = 'day' | 'week';

export type ClientSlotStatus = 'AVAILABLE' | 'UNAVAILABLE' | 'CLOSED' | 'MINE';

export interface ClientTimeSlot {
  startTime: string;
  endTime: string;
  status: ClientSlotStatus;
  appointmentId: string | null;
}

export interface ClientScheduleResponse {
  startDate: string;
  endDate: string;
  timeSlots: ClientTimeSlot[];
  myAppointments: ClientAppointment[];
}
