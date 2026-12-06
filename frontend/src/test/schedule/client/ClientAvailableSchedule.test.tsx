import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useTranslation } from 'react-i18next';
import { AuthContext, type AuthState } from '@/auth/AuthContext';
import ClientAvailableSchedule from '@/pages/schedule/client/ClientAvailableSchedule';
import type { ClientScheduleResponse } from '@/pages/schedule/client/clientTypes';

vi.mock('react-i18next', () => ({
  useTranslation: vi.fn(),
}));

const clientAuth: AuthState = {
  isLoading: false,
  isAuthenticated: true,
  role: 'Client',
  getAccessToken: () => Promise.resolve('client-token'),
};

function slot(time: string, status: string, appointmentId: string | null = null) {
  const [h, m] = time.split(':').map(Number);
  const end = new Date(Date.UTC(2026, 11, 8, h, m + 15));
  const endTime = `${String(end.getUTCHours()).padStart(2, '0')}:${String(end.getUTCMinutes()).padStart(2, '0')}`;
  return {
    startTime: `2026-12-08T${time}:00-05:00`,
    endTime: `2026-12-08T${endTime}:00-05:00`,
    status,
    appointmentId,
  };
}

const schedule: ClientScheduleResponse = {
  startDate: '2026-12-08',
  endDate: '2026-12-08',
  timeZone: 'America/Toronto',
  timeSlots: [
    slot('08:45', 'CLOSED'),
    slot('09:00', 'AVAILABLE'),
    slot('09:15', 'AVAILABLE'),
    slot('09:30', 'MINE', '7'),
    slot('09:45', 'UNAVAILABLE'),
  ] as ClientScheduleResponse['timeSlots'],
  myAppointments: [
    {
      appointmentId: '7',
      serviceNamesFr: ['Manucure'],
      serviceNamesEn: ['Manicure'],
      startTime: '2026-12-08T09:30:00-05:00',
      endTime: '2026-12-08T09:45:00-05:00',
      status: 'Booked',
    },
  ],
  artistReservations: [
    {
      reservationId: '5',
      artistName: 'Jade Martin',
      resourceName: 'A',
      resourceType: 'Chair',
      startTime: '2026-12-08T10:00:00-05:00',
      endTime: '2026-12-08T16:00:00-05:00',
    },
  ],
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

function renderPage(language = 'fr') {
  vi.mocked(useTranslation).mockReturnValue({
    t: (key: string) => key,
    i18n: { language },
  } as unknown as ReturnType<typeof useTranslation>);

  return render(
    <AuthContext.Provider value={clientAuth}>
      <ClientAvailableSchedule />
    </AuthContext.Provider>
  );
}

describe('ClientAvailableSchedule', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('asks for the week schedule with the access token', async () => {
    const fetchMock = mockFetch(200, schedule);

    renderPage();

    await screen.findByText('Jade Martin');
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toMatch(/\/clients\/me\/schedule\?date=\d{4}-\d{2}-\d{2}&view=week$/);
    expect((init.headers as Record<string, string>).Authorization).toBe('Bearer client-token');
  });

  it('shows merged availability blocks, with unavailable times marked', async () => {
    mockFetch(200, schedule);

    renderPage();

    const table = await screen.findByRole('table', { name: 'browse.slotsCaption' });
    const rows = within(table).getAllByRole('row').slice(1);

    expect(rows).toHaveLength(3);
    expect(rows[0]).toHaveTextContent('09:00 – 09:30');
    expect(rows[0]).toHaveTextContent('browse.status.AVAILABLE');
    expect(rows[2]).toHaveTextContent('09:45 – 10:00');
    expect(rows[2]).toHaveTextContent('browse.status.UNAVAILABLE');
  });

  it("shows the client's own appointment instead of unavailable", async () => {
    mockFetch(200, schedule);

    renderPage('fr');

    const table = await screen.findByRole('table', { name: 'browse.slotsCaption' });
    const mine = within(table).getAllByRole('row')[2];

    expect(mine).toHaveTextContent('browse.status.MINE');
    expect(mine).toHaveTextContent('Manucure');
  });

  it('lists which artist reserved which resource, with no way to book', async () => {
    mockFetch(200, schedule);

    renderPage();

    const table = await screen.findByRole('table', { name: 'browse.reservationsCaption' });
    expect(table).toHaveTextContent('Jade Martin');
    expect(table).toHaveTextContent('browse.resourceType.Chair A');
    expect(table).toHaveTextContent('10:00 – 16:00');
    expect(within(table).queryByRole('button')).not.toBeInTheDocument();
    expect(within(table).queryByRole('link')).not.toBeInTheDocument();
  });

  it('says when the salon is closed all day', async () => {
    mockFetch(200, { ...schedule, timeSlots: [slot('08:00', 'CLOSED')], artistReservations: [] });

    renderPage();

    expect(await screen.findByText('browse.closedAllDay')).toBeInTheDocument();
  });

  it('switches to the day view and moves between days', async () => {
    const user = userEvent.setup();
    const fetchMock = mockFetch(200, schedule);

    renderPage();
    await screen.findByText('Jade Martin');

    await user.click(screen.getByRole('button', { name: 'browse.views.day' }));
    await screen.findByText('Jade Martin');
    expect(fetchMock.mock.calls.at(-1)?.[0]).toMatch(/view=day$/);
    expect(screen.getByRole('button', { name: 'browse.views.day' })).toHaveAttribute('aria-pressed', 'true');

    const before = new URL(fetchMock.mock.calls.at(-1)?.[0] as string, 'http://x').searchParams.get('date')!;
    await user.click(screen.getByRole('button', { name: 'browse.next.day' }));
    await screen.findByText('Jade Martin');
    const after = new URL(fetchMock.mock.calls.at(-1)?.[0] as string, 'http://x').searchParams.get('date')!;

    expect(new Date(after).getTime() - new Date(before).getTime()).toBe(24 * 60 * 60 * 1000);
  });

  it('shows a translated error when access is denied', async () => {
    mockFetch(403, { code: 'ACCESS_DENIED' });

    renderPage();

    expect(await screen.findByRole('alert')).toHaveTextContent('auth:errors.ACCESS_DENIED');
  });

  it('falls back to the generic error message', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));

    renderPage();

    expect(await screen.findByRole('alert')).toHaveTextContent('auth:errors.GENERIC');
  });

  it('has no booking actions anywhere on the page', async () => {
    mockFetch(200, schedule);

    renderPage();
    await screen.findByText('Jade Martin');

    const buttons = screen.getAllByRole('button').map(b => b.textContent);
    expect(buttons).toEqual(['browse.views.day', 'browse.views.week', '‹', 'browse.today', '›']);
  });
});
