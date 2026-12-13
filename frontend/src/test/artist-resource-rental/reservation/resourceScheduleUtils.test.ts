
import { describe, expect, it } from 'vitest';

import {
  addDays,
  weekStart,
  weekDays,
  toUtc,
  scheduleRange,
  occupancyPosition,
} from '@/pages/artist-resource-rental/reservation/helpers/resourceScheduleUtils';

describe('Resource schedule date utilities', () => {
  it('moves between dates correctly', () => {
    expect(addDays('2026-12-08', 1)).toBe('2026-12-09');
    expect(addDays('2026-12-08', -1)).toBe('2026-12-07');
  });

  it('starts the week on Monday', () => {
    expect(weekStart('2026-12-08')).toBe('2026-12-07');
    expect(weekDays('2026-12-08')).toHaveLength(7);
  });

  it('converts Montréal winter time to UTC', () => {
    expect(toUtc('2026-12-08', 9).toISOString())
      .toBe('2026-12-08T14:00:00.000Z');
  });

  it('converts Montréal summer time to UTC', () => {
    expect(toUtc('2026-07-08', 9).toISOString())
      .toBe('2026-07-08T13:00:00.000Z');
  });

  it('calculates daily API boundaries', () => {
    const range = scheduleRange('2026-12-08', 'day');

    expect(range.start).toBe('2026-12-08T05:00:00.000Z');
    expect(range.end).toBe('2026-12-09T05:00:00.000Z');
  });

  it('does not display bookings outside business hours', () => {
    expect(
      occupancyPosition(
        '2026-12-08T01:00:00Z',
        '2026-12-08T02:00:00Z',
        '2026-12-08',
      ),
    ).toBeNull();
  });
});