
import {
  describe,
  it,
  expect,
  vi,
  beforeEach,
  afterEach,
} from 'vitest';

import {
  getSchedule,
  getAppointmentDetails,
} from '@/pages/appointment-booking/appointment/owner/scheduleApi';

const fetchMock = vi.fn();

function mockResponse(body: unknown, status = 200) {
  fetchMock.mockResolvedValue(
    new Response(JSON.stringify(body), {
      status,
      headers: {
        'Content-Type': 'application/json',
      },
    }),
  );
}

describe('scheduleApi', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.stubGlobal('fetch', fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('requests the daily schedule', async () => {
    mockResponse({
      appointments: [],
      timeSlots: [],
    });

    await getSchedule('2026-12-01', 'day');

    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining(
        '/api/v1/schedule?date=2026-12-01&view=day',
      ),
      expect.objectContaining({
        method: 'GET',
        cache: 'no-store',
      }),
    );
  });

  it('requests the weekly schedule', async () => {
    mockResponse({
      appointments: [],
      timeSlots: [],
    });

    await getSchedule('2026-12-01', 'week');

    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining(
        '/api/v1/schedule?date=2026-12-01&view=week',
      ),
      expect.any(Object),
    );
  });

  it('requests a specific appointment', async () => {
    mockResponse({
      appointmentId: 'appointment-1',
    });

    const result = await getAppointmentDetails(
      'appointment-1',
    );

    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining(
        '/api/v1/schedule/appointments/appointment-1',
      ),
      expect.any(Object),
    );

    expect(result.appointmentId).toBe('appointment-1');
  });

  it('encodes appointment identifiers safely', async () => {
    mockResponse({});

    await getAppointmentDetails('appointment/1');

    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining(
        '/schedule/appointments/appointment%2F1',
      ),
      expect.any(Object),
    );
  });

  it.each([401, 403, 404, 500])(
    'rejects HTTP status %s',
    async status => {
      mockResponse({ code: 'ERROR' }, status);

      await expect(
        getSchedule('2026-12-01', 'day'),
      ).rejects.toThrow(`HTTP_${status}`);
    },
  );

  it('passes the cancellation signal to fetch', async () => {
    mockResponse({});

    const controller = new AbortController();

    await getSchedule(
      '2026-12-01',
      'day',
      controller.signal,
    );

    expect(fetchMock).toHaveBeenCalledWith(
      expect.any(String),
      expect.objectContaining({
        signal: controller.signal,
      }),
    );
  });

  it('propagates network errors', async () => {
    fetchMock.mockRejectedValue(
      new Error('Network error'),
    );

    await expect(
      getSchedule('2026-12-01', 'day'),
    ).rejects.toThrow('Network error');
  });
});
