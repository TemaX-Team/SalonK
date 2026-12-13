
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
