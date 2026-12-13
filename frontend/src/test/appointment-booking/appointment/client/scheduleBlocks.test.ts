import { describe, it, expect } from 'vitest';
import {
  addDays,
  salonDate,
  salonTime,
  availableStarts,
  withPastUnavailable,
  salonMinutes,
  salonToday,
  toScheduleDays,
} from '@/pages/appointment-booking/appointment/client/scheduleBlocks';
import type { ClientTimeSlot } from '@/pages/appointment-booking/appointment/client/clientTypes';

function slot(
  start: string,
  end: string,
  status: ClientTimeSlot['status'],
  appointmentId: string | null = null
): ClientTimeSlot {
  return { startTime: start, endTime: end, status, appointmentId };
}

describe('toScheduleDays', () => {
  it('merges back-to-back slots with the same status', () => {
    const days = toScheduleDays([
      slot('2026-12-08T09:00:00-05:00', '2026-12-08T09:15:00-05:00', 'AVAILABLE'),
      slot('2026-12-08T09:15:00-05:00', '2026-12-08T09:30:00-05:00', 'AVAILABLE'),
      slot('2026-12-08T09:30:00-05:00', '2026-12-08T09:45:00-05:00', 'MINE', '7'),
      slot('2026-12-08T09:45:00-05:00', '2026-12-08T10:00:00-05:00', 'MINE', '7'),
      slot('2026-12-08T10:00:00-05:00', '2026-12-08T10:15:00-05:00', 'UNAVAILABLE'),
    ]);

    expect(days).toHaveLength(1);
    expect(days[0].blocks).toEqual([
      { start: '2026-12-08T09:00:00-05:00', end: '2026-12-08T09:30:00-05:00', status: 'AVAILABLE', appointmentId: null },
      { start: '2026-12-08T09:30:00-05:00', end: '2026-12-08T10:00:00-05:00', status: 'MINE', appointmentId: '7' },
      { start: '2026-12-08T10:00:00-05:00', end: '2026-12-08T10:15:00-05:00', status: 'UNAVAILABLE', appointmentId: null },
    ]);
  });

  it('keeps two different appointments of the client apart', () => {
    const days = toScheduleDays([
      slot('2026-12-08T09:00:00-05:00', '2026-12-08T09:15:00-05:00', 'MINE', '1'),
      slot('2026-12-08T09:15:00-05:00', '2026-12-08T09:30:00-05:00', 'MINE', '2'),
    ]);

    expect(days[0].blocks).toHaveLength(2);
  });

  it('splits slots into days using the salon date', () => {
    const days = toScheduleDays([
      slot('2026-12-08T23:45:00-05:00', '2026-12-09T00:00:00-05:00', 'CLOSED'),
      slot('2026-12-09T00:00:00-05:00', '2026-12-09T00:15:00-05:00', 'CLOSED'),
    ]);

    expect(days.map(d => d.date)).toEqual(['2026-12-08', '2026-12-09']);
  });
});

describe('date helpers', () => {
  it('reads salon date and time from the ISO string', () => {
    expect(salonDate('2026-12-08T09:15:00-05:00')).toBe('2026-12-08');
    expect(salonTime('2026-12-08T09:15:00-05:00')).toBe('09:15');
  });

  it('adds days across month and year ends', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2026-12-01', -7)).toBe('2026-11-24');
  });

  it("gives today's date in Montréal", () => {
    // 03:00 UTC on 9 Dec is still 8 Dec in Montréal.
    expect(salonToday(new Date('2026-12-09T03:00:00Z'))).toBe('2026-12-08');
  });
});

describe('salonMinutes', () => {
  it('reads minutes since midnight in salon time', () => {
    expect(salonMinutes('2026-12-08T09:15:00-05:00')).toBe(555);
  });
});

describe('availableStarts (SLK-27)', () => {
  const slots: ClientTimeSlot[] = [
    slot('2026-12-08T09:00:00-05:00', '2026-12-08T09:15:00-05:00', 'AVAILABLE'),
    slot('2026-12-08T09:15:00-05:00', '2026-12-08T09:30:00-05:00', 'AVAILABLE'),
    slot('2026-12-08T09:30:00-05:00', '2026-12-08T09:45:00-05:00', 'AVAILABLE'),
    slot('2026-12-08T09:45:00-05:00', '2026-12-08T10:00:00-05:00', 'UNAVAILABLE'),
    slot('2026-12-08T10:00:00-05:00', '2026-12-08T10:15:00-05:00', 'AVAILABLE'),
  ];
  const [day] = toScheduleDays(slots);

  it('keeps only starts where the whole appointment fits', () => {
    expect(availableStarts(day, 30, slots)).toEqual([
      '2026-12-08T09:00:00-05:00',
      '2026-12-08T09:15:00-05:00',
    ]);
  });

  it('allows any available slot for a 15-minute appointment', () => {
    expect(availableStarts(day, 15, slots)).toHaveLength(4);
  });

  it('offers nothing when no stretch is long enough', () => {
    expect(availableStarts(day, 60, slots)).toEqual([]);
  });

  it('skips starts missing from the given slots (e.g. times already past)', () => {
    expect(availableStarts(day, 15, slots.slice(1))).not.toContain('2026-12-08T09:00:00-05:00');
  });
});

describe('withPastUnavailable', () => {
  it('turns free slots that already started into unavailable ones', () => {
    const slots: ClientTimeSlot[] = [
      slot('2026-12-08T09:00:00-05:00', '2026-12-08T09:15:00-05:00', 'AVAILABLE'),
      slot('2026-12-08T09:15:00-05:00', '2026-12-08T09:30:00-05:00', 'AVAILABLE'),
      slot('2026-12-08T09:30:00-05:00', '2026-12-08T09:45:00-05:00', 'MINE', '7'),
    ];
    const now = Date.parse('2026-12-08T09:10:00-05:00');

    expect(withPastUnavailable(slots, now).map(s => s.status)).toEqual([
      'UNAVAILABLE',
      'AVAILABLE',
      'MINE',
    ]);
  });
});
