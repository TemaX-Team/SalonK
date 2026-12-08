import type { ClientSlotStatus, ClientTimeSlot } from './clientTypes';

/** A run of back-to-back slots with the same status, e.g. 09:00–10:30 Available. */
export interface ScheduleBlock {
  start: string;
  end: string;
  status: ClientSlotStatus;
  appointmentId: string | null;
}

export interface ScheduleDay {
  date: string;
  blocks: ScheduleBlock[];
}

/** "2026-12-08T09:15:00-05:00" -> "2026-12-08" (salon date, not the browser's). */
export function salonDate(iso: string): string {
  return iso.slice(0, 10);
}

/** "2026-12-08T09:15:00-05:00" -> "09:15" (salon time, not the browser's). */
export function salonTime(iso: string): string {
  return iso.slice(11, 16);
}

/** Groups the 15-minute slots by day and merges neighbours with the same status. */
export function toScheduleDays(slots: ClientTimeSlot[]): ScheduleDay[] {
  const days: ScheduleDay[] = [];

  for (const slot of slots) {
    const date = salonDate(slot.startTime);
    let day = days[days.length - 1];

    if (!day || day.date !== date) {
      day = { date, blocks: [] };
      days.push(day);
    }

    const last = day.blocks[day.blocks.length - 1];
    if (
      last &&
      last.status === slot.status &&
      last.appointmentId === slot.appointmentId &&
      last.end === slot.startTime
    ) {
      last.end = slot.endTime;
    } else {
      day.blocks.push({
        start: slot.startTime,
        end: slot.endTime,
        status: slot.status,
        appointmentId: slot.appointmentId,
      });
    }
  }

  return days;
}

/** Shifts a YYYY-MM-DD date by a number of days, without time-zone surprises. */
export function addDays(date: string, amount: number): string {
  const [year, month, day] = date.split('-').map(Number);
  const value = new Date(Date.UTC(year, month - 1, day + amount));
  return value.toISOString().slice(0, 10);
}

/** Today's date in Montréal, as YYYY-MM-DD. */
export function salonToday(now: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Toronto',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now);
}
