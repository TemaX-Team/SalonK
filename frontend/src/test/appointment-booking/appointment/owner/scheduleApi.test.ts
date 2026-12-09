import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

import {
  getSchedule,
  getAppointmentDetails,
} from '@/pages/appointment-booking/appointment/owner/scheduleApi';

const fetchMock = vi.fn();

describe('scheduleApi', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.stubGlobal('fetch', fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('requests the daily schedule', async () => {
    fetchMock.mockResolvedValue({
      ok: true,
      json: async () => ({
        appointments: [],
        timeSlots: [],
      }),
    });

    await getSchedule('2026-12-01', 'day');

    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining('/schedule?date=2026-12-01&view=day'),
      expect.objectContaining({
        method: 'GET',
        cache: 'no-store',
      })
    );
  });

  it('requests the weekly schedule', async () => {
    fetchMock.mockResolvedValue({
      ok: true,
      json: async () => ({
        appointments: [],
        timeSlots: [],
      }),
    });

    await getSchedule('2026-12-01', 'week');

    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining('/schedule?date=2026-12-01&view=week'),
      expect.any(Object)
    );
  });

  it('requests a specific appointment', async () => {
    fetchMock.mockResolvedValue({
      ok: true,
      json: async () => ({
        appointmentId: 'appointment-1',
      }),
    });

    const result = await getAppointmentDetails('appointment-1');

    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining('/schedule/appointments/appointment-1'),
      expect.any(Object)
    );

    expect(result.appointmentId).toBe('appointment-1');
  });

  it('encodes appointment identifiers safely', async () => {
    fetchMock.mockResolvedValue({
      ok: true,
      json: async () => ({}),
    });

    await getAppointmentDetails('appointment/1');

    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining('/schedule/appointments/appointment%2F1'),
      expect.any(Object)
    );
  });

  it.each([401, 403, 404, 500])('rejects HTTP status %s', async status => {
    fetchMock.mockResolvedValue({
      ok: false,
      status,
    });

    await expect(getSchedule('2026-12-01', 'day')).rejects.toThrow(
      `HTTP_${status}`
    );
  });

  it('passes the cancellation signal to fetch', async () => {
    fetchMock.mockResolvedValue({
      ok: true,
      json: async () => ({}),
    });

    const controller = new AbortController();

    await getSchedule('2026-12-01', 'day', controller.signal);

    expect(fetchMock).toHaveBeenCalledWith(
      expect.any(String),
      expect.objectContaining({
        signal: controller.signal,
      })
    );
  });

  it('propagates network errors', async () => {
    fetchMock.mockRejectedValue(new Error('Network error'));

    await expect(getSchedule('2026-12-01', 'day')).rejects.toThrow(
      'Network error'
    );
  });
});
