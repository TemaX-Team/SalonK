
import { describe, expect, it } from 'vitest';

import {
  addDays,
  weekStart,
  weekDays,
  toUtc,
  scheduleRange,
  occupancyPosition,
} from '@/pages/schedule/artist/resourceScheduleUtils';

import { getMockResourceSchedule } from
  '@/pages/schedule/artist/resourceScheduleMock';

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

describe('Resource schedule mock data', () => {
  it('contains one chair and one bed', () => {
    const resources = getMockResourceSchedule(
      '2026-12-08',
      'day',
    );

    expect(resources).toHaveLength(2);
    expect(resources.map((r) => r.resourceType))
      .toEqual(['Chair', 'Bed']);
  });

  it('includes both appointment and reservation occupancies', () => {
    const resources = getMockResourceSchedule(
      '2026-12-08',
      'day',
    );

    const sources = resources.flatMap((resource) =>
      resource.occupancies.map((item) => item.source),
    );

    expect(sources).toContain('Appointment');
    expect(sources).toContain('Reservation');
  });

  it('generates occupancies for a whole week', () => {
    const resources = getMockResourceSchedule(
      '2026-12-08',
      'week',
    );

    expect(resources[0].occupancies).toHaveLength(21);
    expect(resources[1].occupancies).toHaveLength(14);
  });
});
