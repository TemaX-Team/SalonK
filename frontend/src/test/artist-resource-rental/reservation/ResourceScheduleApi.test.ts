
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { apiClient } from '@/shared/api/apiClient';
import {
  getResourceSchedule,
  normalizeResourceSchedule,
  getReservationDetails,
} from '@/pages/artist-resource-rental/reservation/helpers/resourceScheduleApi';

vi.mock('@/shared/api/apiClient', () => ({
  apiClient: {
    get: vi.fn(),
  },
}));

const mockedGet = vi.mocked(apiClient.get);

describe('resourceScheduleApi', () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it('normalizes numeric resource enum values', () => {
    const result = normalizeResourceSchedule([
      {
        resourceId: 1,
        resourceType: 0,
        availabilityStatus: 0,
        occupancies: [],
      },
      {
        resourceId: 2,
        resourceType: 1,
        availabilityStatus: 1,
        occupancies: [],
      },
    ]);

    expect(result).toEqual([
      {
        resourceId: 1,
        resourceType: 'Chair',
        availabilityStatus: 'Available',
        occupancies: [],
      },
      {
        resourceId: 2,
        resourceType: 'Bed',
        availabilityStatus: 'Unavailable',
        occupancies: [],
      },
    ]);
  });

  it('accepts string resource enum values', () => {
    const result = normalizeResourceSchedule([
      {
        resourceId: 3,
        resourceType: 'Chair',
        availabilityStatus: 'Available',
        occupancies: [],
      },
      {
        resourceId: 4,
        resourceType: 'Bed',
        availabilityStatus: 'Unavailable',
        occupancies: [],
      },
    ]);

    expect(result.map(r => r.resourceType))
      .toEqual(['Chair', 'Bed']);
  });

  it('rejects unknown resource types', () => {
    expect(() =>
      normalizeResourceSchedule([{
        resourceId: 1,
        resourceType: 99,
        availabilityStatus: 0,
        occupancies: [],
      }]),
    ).toThrow('Unknown resource type: 99');
  });

  it('rejects unknown availability statuses', () => {
    expect(() =>
      normalizeResourceSchedule([{
        resourceId: 1,
        resourceType: 0,
        availabilityStatus: 99,
        occupancies: [],
      }]),
    ).toThrow('Unknown availability status: 99');
  });

  it('requests the correct date range', async () => {
    mockedGet.mockResolvedValueOnce([]);

    await getResourceSchedule(
      '2026-12-08T05:00:00.000Z',
      '2026-12-09T05:00:00.000Z',
    );

    expect(mockedGet).toHaveBeenCalledWith(
      '/api/v1/reservations/schedule?' +
        'start=2026-12-08T05%3A00%3A00.000Z&' +
        'end=2026-12-09T05%3A00%3A00.000Z',
      { signal: undefined, token: undefined },
    );
  });

  it('forwards abort signals and authentication tokens', async () => {
    mockedGet.mockResolvedValueOnce([]);

    const controller = new AbortController();

    await getResourceSchedule(
      '2026-12-08',
      '2026-12-09',
      controller.signal,
      'test-token',
    );

    expect(mockedGet).toHaveBeenCalledWith(
      expect.any(String),
      {
        signal: controller.signal,
        token: 'test-token',
      },
    );
  });

  it('preserves reservation ownership data', () => {
    const result = normalizeResourceSchedule([{
      resourceId: 1,
      resourceType: 0,
      availabilityStatus: 0,
      occupancies: [{
        referenceId: 10,
        source: 'Reservation',
        startTime: '2026-12-08T14:00:00Z',
        endTime: '2026-12-08T15:00:00Z',
        isMine: true,
      }],
    }]);

    expect(result[0].occupancies[0].isMine).toBe(true);
  });

  it('propagates API failures', async () => {
    mockedGet.mockRejectedValueOnce(new Error('Network error'));

    await expect(
      getResourceSchedule('2026-12-08', '2026-12-09'),
    ).rejects.toThrow('Network error');
  });


  it('requests details for the selected reservation', async () => {
    const details = {
      reservationId: 10,
      resourceId: 1,
      resourceType: 'Chair',
      artistName: 'Test Artist',
      startTime: '2026-12-08T14:00:00Z',
      endTime: '2026-12-08T15:00:00Z',
      status: 'Active',
      note: 'Test reservation',
    };

    mockedGet.mockResolvedValueOnce(details);

    const controller = new AbortController();

    const result = await getReservationDetails(
      10,
      controller.signal,
    );

    expect(mockedGet).toHaveBeenCalledWith(
      '/api/v1/reservations/10',
      { signal: controller.signal },
    );

    expect(result).toEqual(details);
  });

});
