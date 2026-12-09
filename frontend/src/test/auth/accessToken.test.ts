import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { setAccessTokenProvider, getApiAccessToken } from '@/auth/accessToken';
import { getSchedule } from '@/pages/appointment-booking/appointment/owner/scheduleApi';

const fetchMock = vi.fn();

describe('API access token', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.stubGlobal('fetch', fetchMock);
    fetchMock.mockResolvedValue({ ok: true, json: async () => ({}) });
  });

  afterEach(() => {
    setAccessTokenProvider(() => Promise.resolve(null));
    vi.unstubAllGlobals();
  });

  it('has no token until the login registers a provider', async () => {
    expect(await getApiAccessToken()).toBeNull();
  });

  it('sends the Owner token with schedule requests', async () => {
    setAccessTokenProvider(() => Promise.resolve('owner-token'));

    await getSchedule('2026-12-01', 'day');

    const [, init] = fetchMock.mock.calls[0];
    expect(
      new Headers(init.headers).get('Authorization')
    ).toBe('Bearer owner-token');
  });

  it('sends no Authorization header when signed out', async () => {
    await getSchedule('2026-12-01', 'day');

    const [, init] = fetchMock.mock.calls[0];
    expect(init.headers).not.toHaveProperty('Authorization');
  });
});
