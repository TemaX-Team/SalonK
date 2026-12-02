export type ScheduleView = 'day' | 'week';

export interface AppointmentSummary {
  appointmentId: string;
  clientName: string;
  clientEmail: string;
  serviceNames: string[];
  serviceNamesFr: string[];
  serviceNamesEn: string[];
  startTime: string;
  endTime: string;
  status: string;
}

export interface AppointmentDetails extends AppointmentSummary {
  clientPhoneNumber: string | null;
  assignedArtistName: string | null;
  durationMinutes: number;
  totalPrice: number | null;
  notes: string | null;
}

export interface ScheduleTimeSlot {
  startTime: string;
  endTime: string;
  isAvailable: boolean;
  unavailabilityReason: string | null;
}

export interface ScheduleResponse {
  startDate: string;
  endDate: string;
  timeZone: string;
  appointments: AppointmentSummary[];
  timeSlots: ScheduleTimeSlot[];
}
