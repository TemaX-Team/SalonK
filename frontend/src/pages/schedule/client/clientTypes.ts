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

export interface ArtistReservation {
  reservationId: string;
  artistName: string;
  resourceName: string;
  resourceType: 'Chair' | 'Bed';
  startTime: string;
  endTime: string;
}

export interface ClientScheduleResponse {
  startDate: string;
  endDate: string;
  timeZone: string;
  timeSlots: ClientTimeSlot[];
  myAppointments: ClientAppointment[];
  artistReservations: ArtistReservation[];
}
