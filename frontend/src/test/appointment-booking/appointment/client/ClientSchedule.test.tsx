import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { useTranslation } from 'react-i18next';
import { AuthContext, type AuthState } from '@/auth/AuthContext';
import ClientSchedule from '@/pages/appointment-booking/appointment/client/ClientSchedule';

vi.mock('react-i18next', () => ({
  useTranslation: vi.fn(),
}));

const clientAuth: AuthState = {
  isLoading: false,
  isAuthenticated: true,
  role: 'Client',
  getAccessToken: () => Promise.resolve('client-token'),
};

function mockFetch(status: number, body: unknown) {
  const fetchMock = vi.fn().mockResolvedValue({
    ok: status >= 200 && status < 300,
    status,
    json: () => Promise.resolve(body),
  });
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

function renderSchedule(language = 'fr') {
  vi.mocked(useTranslation).mockReturnValue({
    t: (key: string) => key,
    i18n: { language },
  } as unknown as ReturnType<typeof useTranslation>);

  return render(
    <AuthContext.Provider value={clientAuth}>
      <ClientSchedule />
    </AuthContext.Provider>
  );
}

const appointment = {
  appointmentId: '7',
  serviceNamesFr: ['Manucure'],
  serviceNamesEn: ['Manicure'],
  startTime: '2026-12-10T13:30:00-05:00',
  endTime: '2026-12-10T14:15:00-05:00',
  status: 'Booked',
};

describe('ClientSchedule', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('lists the appointments in French and sends the access token', async () => {
    const fetchMock = mockFetch(200, [appointment]);

    renderSchedule('fr');

    expect(await screen.findByText('Manucure')).toBeInTheDocument();
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toMatch(/\/clients\/me\/appointments$/);
    expect((init.headers as Record<string, string>).Authorization).toBe(
      'Bearer client-token'
    );
  });

  it('uses English service names in English', async () => {
    mockFetch(200, [appointment]);

    renderSchedule('en');

    expect(await screen.findByText('Manicure')).toBeInTheDocument();
  });

  it('shows the empty state', async () => {
    mockFetch(200, []);

    renderSchedule();

    expect(await screen.findByText('schedule.empty')).toBeInTheDocument();
  });

  it('shows a translated access-denied message on 403', async () => {
    mockFetch(403, { code: 'ACCESS_DENIED' });

    renderSchedule();

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'auth:errors.ACCESS_DENIED'
    );
  });

  it('falls back to the generic error when the response has no code', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: false,
        status: 500,
        json: () => Promise.reject(new Error('no body')),
      })
    );

    renderSchedule();

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'auth:errors.GENERIC'
    );
  });

  it('falls back to the generic error when the request itself fails', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));

    renderSchedule();

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'auth:errors.GENERIC'
    );
  });
});
