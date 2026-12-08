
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
}

export interface ResourceSchedule {
  resourceId: number;
  resourceType: ResourceType;
  availabilityStatus: ResourceAvailabilityStatus;
  occupancies: ResourceOccupancy[];
}

export type ScheduleView = 'day' | 'week';
