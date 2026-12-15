
import { describe, expect, it } from 'vitest';

import {
  OPENING_HOUR,
  CLOSING_HOUR,
  SLOT_INTERVAL,
  DURATIONS,
  getMonthRange,
  getMonthDates,
  changeMonth,
  getStartTime,
  isReservationAvailable,
  getAvailableStartTimes,
} from '@/pages/artist-resource-rental/reservation/helpers/reservationAvailability';

import type {
  ResourceSchedule,
  ResourceOccupancy,
} from '@/pages/artist-resource-rental/reservation/helpers/resourceScheduleTypes';

const DATE = '2027-01-15';
const NOW = Date.parse('2027-01-14T12:00:00Z');

function createResource(
  overrides: Partial<ResourceSchedule> = {},
): ResourceSchedule {
  return {
    resourceId: 1,
    resourceType: 'Chair',
    availabilityStatus: 'Available',
    occupancies: [],
    ...overrides,
  };
}

function createOccupancy(
  overrides: Partial<ResourceOccupancy> = {},
): ResourceOccupancy {
  return {
    referenceId: 1,
    source: 'Reservation',
    startTime: getStartTime(DATE, 600).toISOString(),
    endTime: getStartTime(DATE, 660).toISOString(),
    isMine: false,
    ...overrides,
  };
}

describe('reservationAvailability', () => {
  describe('booking configuration', () => {
    it('uses the configured salon opening hours', () => {
      expect(OPENING_HOUR).toBe(9);
      expect(CLOSING_HOUR).toBe(17);
    });

    it('uses 15-minute intervals', () => {
      expect(SLOT_INTERVAL).toBe(15);
    });

    it('generates all valid durations', () => {
      expect(DURATIONS).toHaveLength(32);
      expect(DURATIONS[0]).toBe(15);
      expect(DURATIONS.at(-1)).toBe(480);

      expect(
        DURATIONS.every(
          (duration) => duration % 15 === 0,
        ),
      ).toBe(true);
    });
  });

  describe('getMonthRange', () => {
    it('returns the UTC range for a winter month', () => {
      expect(getMonthRange('2027-01')).toEqual({
        start: '2027-01-01T05:00:00.000Z',
        end: '2027-02-01T05:00:00.000Z',
      });
    });

    it('returns the UTC range for a summer month', () => {
      expect(getMonthRange('2027-07')).toEqual({
        start: '2027-07-01T04:00:00.000Z',
        end: '2027-08-01T04:00:00.000Z',
      });
    });

    it('handles the daylight saving transition', () => {
      expect(getMonthRange('2027-03')).toEqual({
        start: '2027-03-01T05:00:00.000Z',
        end: '2027-04-01T04:00:00.000Z',
      });
    });

    it('handles the end of the year', () => {
      expect(getMonthRange('2027-12')).toEqual({
        start: '2027-12-01T05:00:00.000Z',
        end: '2028-01-01T05:00:00.000Z',
      });
    });
  });

  describe('getMonthDates', () => {
    it.each([
      ['2027-01', 31],
      ['2027-02', 28],
      ['2028-02', 29],
      ['2027-04', 30],
      ['2027-12', 31],
    ])(
      'generates the correct dates for %s',
      (month, expectedDays) => {
        const dates = getMonthDates(month);

        expect(dates).toHaveLength(expectedDays);
        expect(dates[0]).toBe(`${month}-01`);
        expect(dates.at(-1)).toBe(
          `${month}-${expectedDays}`,
        );
      },
    );
  });

  describe('changeMonth', () => {
    it.each([
      ['2027-01', 1, '2027-02'],
      ['2027-02', -1, '2027-01'],
      ['2027-12', 1, '2028-01'],
      ['2027-01', -1, '2026-12'],
      ['2027-01', 0, '2027-01'],
    ])(
      'changes %s by %i months',
      (month, amount, expected) => {
        expect(changeMonth(month, amount)).toBe(
          expected,
        );
      },
    );
  });

  describe('getStartTime', () => {
    it('converts winter salon time to UTC', () => {
      expect(
        getStartTime(DATE, 540).toISOString(),
      ).toBe('2027-01-15T14:00:00.000Z');
    });

    it('converts summer salon time to UTC', () => {
      expect(
        getStartTime('2027-07-15', 540).toISOString(),
      ).toBe('2027-07-15T13:00:00.000Z');
    });

    it('preserves 15-minute increments', () => {
      expect(
        getStartTime(DATE, 555).toISOString(),
      ).toBe('2027-01-15T14:15:00.000Z');
    });
  });

  describe('isReservationAvailable', () => {
    it('accepts an available chair', () => {
      expect(
        isReservationAvailable(
          [createResource()],
          'Chair',
          DATE,
          540,
          60,
          NOW,
        ),
      ).toBe(true);
    });

    it('accepts an available bed', () => {
      expect(
        isReservationAvailable(
          [createResource({ resourceType: 'Bed' })],
          'Bed',
          DATE,
          540,
          60,
          NOW,
        ),
      ).toBe(true);
    });

    it('rejects when no resources exist', () => {
      expect(
        isReservationAvailable(
          [],
          'Chair',
          DATE,
          540,
          60,
          NOW,
        ),
      ).toBe(false);
    });

    it('rejects a different resource type', () => {
      expect(
        isReservationAvailable(
          [createResource({ resourceType: 'Bed' })],
          'Chair',
          DATE,
          540,
          60,
          NOW,
        ),
      ).toBe(false);
    });

    it('rejects an unavailable resource', () => {
      expect(
        isReservationAvailable(
          [
            createResource({
              availabilityStatus: 'Unavailable',
            }),
          ],
          'Chair',
          DATE,
          540,
          60,
          NOW,
        ),
      ).toBe(false);
    });

    it.each([0, -15, 17, 61])(
      'rejects invalid duration %i',
      (duration) => {
        expect(
          isReservationAvailable(
            [createResource()],
            'Chair',
            DATE,
            540,
            duration,
            NOW,
          ),
        ).toBe(false);
      },
    );

    it('rejects invalid start-time increments', () => {
      expect(
        isReservationAvailable(
          [createResource()],
          'Chair',
          DATE,
          547,
          60,
          NOW,
        ),
      ).toBe(false);
    });

    it('rejects times before opening', () => {
      expect(
        isReservationAvailable(
          [createResource()],
          'Chair',
          DATE,
          525,
          60,
          NOW,
        ),
      ).toBe(false);
    });

    it('rejects reservations ending after closing', () => {
      expect(
        isReservationAvailable(
          [createResource()],
          'Chair',
          DATE,
          990,
          60,
          NOW,
        ),
      ).toBe(false);
    });

    it('accepts reservations ending exactly at closing', () => {
      expect(
        isReservationAvailable(
          [createResource()],
          'Chair',
          DATE,
          960,
          60,
          NOW,
        ),
      ).toBe(true);
    });

    it('rejects reservations in the past', () => {
      expect(
        isReservationAvailable(
          [createResource()],
          'Chair',
          '2027-01-13',
          540,
          60,
          NOW,
        ),
      ).toBe(false);
    });

    it('rejects a reservation starting exactly now', () => {
      expect(
        isReservationAvailable(
          [createResource()],
          'Chair',
          DATE,
          540,
          60,
          getStartTime(DATE, 540).getTime(),
        ),
      ).toBe(false);
    });

    it('rejects invalid date strings', () => {
      expect(
        isReservationAvailable(
          [createResource()],
          'Chair',
          'invalid-date',
          540,
          60,
          NOW,
        ),
      ).toBe(false);
    });

    it.each([
      [555, 60],
      [600, 60],
      [615, 30],
      [645, 60],
      [540, 180],
    ])(
      'rejects overlapping reservation at %i for %i minutes',
      (start, duration) => {
        expect(
          isReservationAvailable(
            [
              createResource({
                occupancies: [createOccupancy()],
              }),
            ],
            'Chair',
            DATE,
            start,
            duration,
            NOW,
          ),
        ).toBe(false);
      },
    );

    it('rejects overlapping client appointments', () => {
      expect(
        isReservationAvailable(
          [
            createResource({
              occupancies: [
                createOccupancy({
                  source: 'Appointment',
                }),
              ],
            }),
          ],
          'Chair',
          DATE,
          600,
          60,
          NOW,
        ),
      ).toBe(false);
    });

    it('accepts a reservation ending when another starts', () => {
      expect(
        isReservationAvailable(
          [
            createResource({
              occupancies: [createOccupancy()],
            }),
          ],
          'Chair',
          DATE,
          540,
          60,
          NOW,
        ),
      ).toBe(true);
    });

    it('accepts a reservation starting when another ends', () => {
      expect(
        isReservationAvailable(
          [
            createResource({
              occupancies: [createOccupancy()],
            }),
          ],
          'Chair',
          DATE,
          660,
          60,
          NOW,
        ),
      ).toBe(true);
    });

    it('accepts another available physical resource', () => {
      expect(
        isReservationAvailable(
          [
            createResource({
              occupancies: [createOccupancy()],
            }),
            createResource({ resourceId: 2 }),
          ],
          'Chair',
          DATE,
          600,
          60,
          NOW,
        ),
      ).toBe(true);
    });

    it('requires one resource to be free for the entire duration', () => {
      const resources = [
        createResource({
          occupancies: [
            createOccupancy({
              startTime:
                getStartTime(DATE, 540).toISOString(),
              endTime:
                getStartTime(DATE, 570).toISOString(),
            }),
          ],
        }),
        createResource({
          resourceId: 2,
          occupancies: [
            createOccupancy({
              startTime:
                getStartTime(DATE, 570).toISOString(),
              endTime:
                getStartTime(DATE, 600).toISOString(),
            }),
          ],
        }),
      ];

      expect(
        isReservationAvailable(
          resources,
          'Chair',
          DATE,
          540,
          60,
          NOW,
        ),
      ).toBe(false);
    });

    it.each([
      { startTime: 'invalid' },
      { endTime: 'invalid' },
    ])(
      'rejects malformed occupancy timestamps',
      (overrides) => {
        expect(
          isReservationAvailable(
            [
              createResource({
                occupancies: [
                  createOccupancy(overrides),
                ],
              }),
            ],
            'Chair',
            DATE,
            540,
            60,
            NOW,
          ),
        ).toBe(false);
      },
    );

    it('uses the current time when now is omitted', () => {
      expect(
        isReservationAvailable(
          [createResource()],
          'Chair',
          '2000-01-01',
          540,
          60,
        ),
      ).toBe(false);
    });
  });

  describe('getAvailableStartTimes', () => {
    it('generates every available 15-minute slot', () => {
      const times = getAvailableStartTimes(
        [createResource()],
        'Chair',
        DATE,
        60,
        NOW,
      );

      expect(times).toHaveLength(29);
      expect(times[0]).toBe(540);
      expect(times.at(-1)).toBe(960);

      expect(
        times.every((time) => time % 15 === 0),
      ).toBe(true);
    });

    it('removes slots overlapping an occupancy', () => {
      const times = getAvailableStartTimes(
        [
          createResource({
            occupancies: [createOccupancy()],
          }),
        ],
        'Chair',
        DATE,
        60,
        NOW,
      );

      expect(times).toContain(540);
      expect(times).not.toContain(555);
      expect(times).not.toContain(600);
      expect(times).not.toContain(645);
      expect(times).toContain(660);
    });

    it('recalculates availability for longer durations', () => {
      const times = getAvailableStartTimes(
        [createResource()],
        'Chair',
        DATE,
        120,
        NOW,
      );

      expect(times).toHaveLength(25);
      expect(times.at(-1)).toBe(900);
    });

    it('returns no slots when no resources are available', () => {
      expect(
        getAvailableStartTimes(
          [],
          'Chair',
          DATE,
          60,
          NOW,
        ),
      ).toEqual([]);
    });

    it('uses the current time by default', () => {
      expect(
        getAvailableStartTimes(
          [createResource()],
          'Chair',
          '2000-01-01',
          60,
        ),
      ).toEqual([]);
    });
  });
});
