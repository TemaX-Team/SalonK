
export type ResourceType = 'Chair' | 'Bed';

export type ResourceAvailabilityStatus =
  | 'Available'
  | 'Unavailable';

export type OccupancySource =
  | 'Appointment'
  | 'Reservation';

export interface ResourceOccupancy {
  referenceId: number;
  source: OccupancySource;
  startTime: string;
  endTime: string;
  isMine?: boolean;
}

export interface ResourceSchedule {
  resourceId: number;
  resourceType: ResourceType;
  availabilityStatus: ResourceAvailabilityStatus;
  occupancies: ResourceOccupancy[];
}
export interface ReservationDetails {
  reservationId: number;
  resourceId: number;
  resourceType: ResourceType;
  artistName: string;
  startTime: string;
  endTime: string;
  status: 'Active' | 'CheckedOut' | 'Cancelled';
  note: string | null;
}
export type ScheduleView = 'day' | 'week';

export type ReservationStatus =
  | 'Active'
  | 'CheckedOut'
  | 'Cancelled';

export interface CreateReservationRequest {
  startTime: string;
  durationMinutes: number;
  resourceType: ResourceType;
}

export interface AddReservationNoteRequest {
  note: string;
}

export interface ReservationResponse {
  reservationId: number;
  resourceId: number;
  resourceType: ResourceType;
  startTime: string;
  endTime: string;
  status: ReservationStatus;
  message: string;
}
