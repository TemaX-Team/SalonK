
import type {
  ResourceSchedule,
  ResourceOccupancy,
  ScheduleView,
} from './resourceScheduleTypes';

import {
  addDays,
  scheduleRange,
  toUtc,
} from './resourceScheduleUtils';

function occupancy(
  referenceId: number,
  source: ResourceOccupancy['source'],
  date: string,
  startHour: number,
  startMinute: number,
  endHour: number,
  endMinute: number,
): ResourceOccupancy {
  return {
    referenceId,
    source,
    startTime: toUtc(date, startHour, startMinute).toISOString(),
    endTime: toUtc(date, endHour, endMinute).toISOString(),
  };
}

export function getMockResourceSchedule(
  date: string,
  view: ScheduleView,
): ResourceSchedule[] {
  const { start, end } = scheduleRange(date, view);

  const startDate = new Date(start);
  const endDate = new Date(end);

  // Date keys used only to determine the selected local days.
  const firstDay = view === 'week'
    ? (() => {
        const day = new Date(`${date}T12:00:00Z`).getUTCDay();
        return addDays(date, -(day === 0 ? 6 : day - 1));
      })()
    : date;

  const count = view === 'week' ? 7 : 1;

  const chairOccupancies: ResourceOccupancy[] = [];
  const bedOccupancies: ResourceOccupancy[] = [];

  for (let index = 0; index < count; index++) {
    const currentDate = addDays(firstDay, index);
    const id = (index + 1) * 100;

    chairOccupancies.push(
      occupancy(id + 1, 'Appointment', currentDate, 9, 30, 10, 30),
      occupancy(id + 2, 'Reservation', currentDate, 14, 0, 15, 0),
      occupancy(id + 3, 'Appointment', currentDate, 16, 0, 17, 0),
    );

    bedOccupancies.push(
      occupancy(id + 4, 'Reservation', currentDate, 11, 0, 12, 30),
      occupancy(id + 3, 'Appointment', currentDate, 16, 0, 17, 0),
    );
  }

  // Prevent unused date-range variables from becoming separate
  // sources of mock-data truth.
  void startDate;
  void endDate;

  return [
    {
      resourceId: 1,
      resourceType: 'Chair',
      availabilityStatus: 'Available',
      occupancies: chairOccupancies,
    },
    {
      resourceId: 2,
      resourceType: 'Bed',
      availabilityStatus: 'Available',
      occupancies: bedOccupancies,
    },
  ];
}
