import type {
  ResourceSchedule,
  ResourceType,
} from './resourceScheduleTypes';

import {
  addDays,
  toUtc,
} from './resourceScheduleUtils';

export const OPENING_HOUR = 9;
export const CLOSING_HOUR = 17;
export const SLOT_INTERVAL = 15;

export const DURATIONS = Array.from(
  {
    length:
      ((CLOSING_HOUR - OPENING_HOUR) * 60) / SLOT_INTERVAL,
  },
  (_, index) => (index + 1) * SLOT_INTERVAL,
);

export function getMonthRange(month: string) {
  const firstDay = `${month}-01`;

  const nextMonth = new Date(`${firstDay}T12:00:00Z`);
  nextMonth.setUTCMonth(nextMonth.getUTCMonth() + 1);

  const endDate = nextMonth.toISOString().slice(0, 10);

  return {
    start: toUtc(firstDay).toISOString(),
    end: toUtc(endDate).toISOString(),
  };
}

export function getMonthDates(month: string): string[] {
  const firstDay = `${month}-01`;
  const dates: string[] = [];

  let current = firstDay;

  while (current.startsWith(month)) {
    dates.push(current);
    current = addDays(current, 1);
  }

  return dates;
}

export function changeMonth(month: string, amount: number) {
  const date = new Date(`${month}-01T12:00:00Z`);

  date.setUTCMonth(date.getUTCMonth() + amount);

  return date.toISOString().slice(0, 7);
}

export function getStartTime(date: string, minutes: number) {
  return toUtc(
    date,
    Math.floor(minutes / 60),
    minutes % 60,
  );
}

export function isReservationAvailable(
  resources: ResourceSchedule[],
  resourceType: ResourceType,
  date: string,
  startMinutes: number,
  duration: number,
  now = Date.now(),
): boolean {
  if (
    duration <= 0 ||
    duration % SLOT_INTERVAL !== 0 ||
    startMinutes % SLOT_INTERVAL !== 0 ||
    startMinutes < OPENING_HOUR * 60 ||
    startMinutes + duration > CLOSING_HOUR * 60
  ) {
    return false;
  }

  let start: number;

    try {
    start = getStartTime(date, startMinutes).getTime();
    } catch {
    return false;
    }
  const end = start + duration * 60_000;

  if (!Number.isFinite(start) || start <= now) {
    return false;
  }

  return resources.some((resource) => {
    if (
      resource.resourceType !== resourceType ||
      resource.availabilityStatus !== 'Available'
    ) {
      return false;
    }

    return resource.occupancies.every((occupancy) => {
      const occupiedStart = Date.parse(occupancy.startTime);
      const occupiedEnd = Date.parse(occupancy.endTime);

      if (
        !Number.isFinite(occupiedStart) ||
        !Number.isFinite(occupiedEnd)
      ) {
        return false;
      }

      return !(
        start < occupiedEnd &&
        end > occupiedStart
      );
    });
  });
}

export function getAvailableStartTimes(
  resources: ResourceSchedule[],
  resourceType: ResourceType,
  date: string,
  duration: number,
  now = Date.now(),
): number[] {
  const times: number[] = [];

  for (
    let minutes = OPENING_HOUR * 60;
    minutes < CLOSING_HOUR * 60;
    minutes += SLOT_INTERVAL
  ) {
    if (
      isReservationAvailable(
        resources,
        resourceType,
        date,
        minutes,
        duration,
        now,
      )
    ) {
      times.push(minutes);
    }
  }

  return times;
}