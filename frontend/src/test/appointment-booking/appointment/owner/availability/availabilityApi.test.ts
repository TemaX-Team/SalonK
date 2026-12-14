import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  blockPeriod,
  getBlockedPeriods,
  removeBlockedPeriod,
  type BlockedPeriod,
} from '@/pages/appointment-booking/appointment/owner/availability/availabilityApi';

// SLK-34: the API client for BlockedPeriodController (/api/v1/blocked-periods).

const period: BlockedPeriod = {
  blockedPeriodId: 3,
  startDate: '2031-03-04',
  endDate: '2031-03-06',
  reason: 'Vacances',
};

const appointment = {
  appointmentId: '12',
  clientName: 'Maria',
  serviceNamesFr: ['Maquillage'],
  serviceNamesEn: ['Makeup'],
  startTime: '2031-03-05T10:00:00-05:00',
  endTime: '2031-03-05T11:00:00-05:00',
  status: 'Booked',
};

function mockFetch(status: number, body?: unknown) {
  const fetchMock = vi.fn().mockResolvedValue(
    new Response(body === undefined ? null : JSON.stringify(body), {
      status,
      headers: { 'Content-Type': 'application/json' },
    })
  );
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('availabilityApi', () => {
  it('getBlockedPeriods requests GET /api/v1/blocked-periods', async () => {
    const fetchMock = mockFetch(200, [period]);

    await expect(getBlockedPeriods()).resolves.toEqual([period]);
    expect(fetchMock.mock.calls[0][0]).toBe('/api/v1/blocked-periods');
  });

  it('getBlockedPeriods fails on an HTTP error', async () => {
    mockFetch(500, {});

    await expect(getBlockedPeriods()).rejects.toThrow('HTTP 500');
  });

  it('blockPeriod posts the period and returns the created one', async () => {
    const fetchMock = mockFetch(201, { ...period, overlappingAppointments: [] });
    const request = { startDate: '2031-03-04', endDate: '2031-03-06', reason: 'Vacances', confirmOverlap: false };

    const result = await blockPeriod(request);

    expect(result).toEqual({ kind: 'created', period: { ...period, overlappingAppointments: [] } });
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe('/api/v1/blocked-periods');
    expect(init.method).toBe('POST');
    expect(JSON.parse(init.body)).toEqual(request);
  });

  it('blockPeriod returns the overlapping appointments on 409 APPOINTMENTS_OVERLAP', async () => {
    mockFetch(409, { code: 'APPOINTMENTS_OVERLAP', overlappingAppointments: [appointment] });

    const result = await blockPeriod({ startDate: '2031-03-04', endDate: null, reason: null, confirmOverlap: false });

    expect(result).toEqual({ kind: 'overlap', appointments: [appointment] });
  });

  it.each([
    [400, { code: 'BLOCKED_PERIOD_IN_PAST' }, 'BLOCKED_PERIOD_IN_PAST'],
    [409, { code: 'BLOCKED_PERIOD_ALREADY_BLOCKED' }, 'BLOCKED_PERIOD_ALREADY_BLOCKED'],
    [400, { errors: { EndDate: ['bad'] } }, 'invalid'],
    [500, {}, 'failed'],
  ])('blockPeriod turns HTTP %i into an error code', async (status, body, code) => {
    mockFetch(status, body);

    const result = await blockPeriod({ startDate: '2031-03-04', endDate: null, reason: null, confirmOverlap: false });

    expect(result).toEqual({ kind: 'error', code });
  });

  it('removeBlockedPeriod sends DELETE /api/v1/blocked-periods/{id}', async () => {
    const fetchMock = mockFetch(204);

    await removeBlockedPeriod(3);

    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe('/api/v1/blocked-periods/3');
    expect(init.method).toBe('DELETE');
  });

  it('removeBlockedPeriod treats an already removed period as removed', async () => {
    mockFetch(404, { code: 'BLOCKED_PERIOD_NOT_FOUND' });

    await expect(removeBlockedPeriod(3)).resolves.toBeUndefined();
  });

  it('removeBlockedPeriod fails on other errors', async () => {
    mockFetch(500, {});

    await expect(removeBlockedPeriod(3)).rejects.toThrow('HTTP 500');
  });
});
