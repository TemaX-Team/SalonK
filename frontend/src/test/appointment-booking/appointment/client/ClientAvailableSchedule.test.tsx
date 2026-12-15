import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { AuthContext, type AuthState } from '@/auth/AuthContext';
import ClientAvailableSchedule from '@/pages/appointment-booking/appointment/client/ClientAvailableSchedule';
import type { ClientScheduleResponse } from '@/pages/appointment-booking/appointment/client/clientTypes';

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
  const end = new Date(Date.UTC(2030, 11, 10, h, m + 15));
  const endTime = `${String(end.getUTCHours()).padStart(2, '0')}:${String(end.getUTCMinutes()).padStart(2, '0')}`;
  return {
    startTime: `2030-12-10T${time}:00-05:00`,
    endTime: `2030-12-10T${endTime}:00-05:00`,
    status,
    appointmentId,
  };
}

// A Tuesday far in the future: times already past are shown as unavailable.
const schedule: ClientScheduleResponse = {
  startDate: '2030-12-10',
  endDate: '2030-12-10',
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
      startTime: '2030-12-10T09:30:00-05:00',
      endTime: '2030-12-10T09:45:00-05:00',
      status: 'Booked',
    },
  ],
};

function mockFetch(status: number, body: unknown) {
  const ok = status >= 200 && status < 300;

  const fetchMock = vi.fn().mockImplementation((url: string) => {
    const responseBody =
      ok && /\/clients\/me$/.test(url)
        ? { clientId: '42' }
        : body;

    return Promise.resolve(
      new Response(JSON.stringify(responseBody), {
        status,
        headers: {
          'Content-Type': 'application/json',
        },
      }),
    );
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
    <MemoryRouter>
      <AuthContext.Provider value={clientAuth}>
        <ClientAvailableSchedule />
      </AuthContext.Provider>
    </MemoryRouter>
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

    await screen.findByRole('region', { name: /10/ });
    const [url, init] = fetchMock.mock.calls.at(-1) as [string, RequestInit];
    expect(url).toMatch(/\/clients\/42\/appointments\?date=\d{4}-\d{2}-\d{2}&view=week$/);
    expect(
      new Headers(init.headers).get('Authorization'),
    ).toBe('Bearer client-token');
  });

  it('shows the schedule as a timetable with one column per day', async () => {
    mockFetch(200, schedule);

    const { container } = renderPage();

    const day = await screen.findByRole('region', { name: /10/ });
    expect(container.querySelector('.tt-grid')).toHaveAttribute('data-days', '1');
    expect(container.querySelectorAll('.tt-hour-label')).toHaveLength(10);
    expect(within(day).getByRole('list')).toBeInTheDocument();
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
  });

  it('shows merged availability blocks, with unavailable times marked', async () => {
    mockFetch(200, schedule);

    const { container } = renderPage();
    await screen.findByRole('region', { name: /10/ });

    const available = container.querySelector('.tt-available');
    const unavailable = container.querySelector('.tt-unavailable');
    expect(available).toHaveTextContent('09:00 – 09:30');
    expect(available).toHaveTextContent('browse.status.AVAILABLE');
    expect(unavailable).toHaveTextContent('09:45 – 10:00');
    expect(unavailable).toHaveTextContent('browse.status.UNAVAILABLE');
  });

  it("shows the client's own appointment instead of unavailable, linking to their list", async () => {
    mockFetch(200, schedule);

    renderPage('fr');

    const mine = await screen.findByRole('link', { name: /browse\.status\.MINE/ });
    expect(mine).toHaveTextContent('09:30 – 09:45');
    expect(mine).toHaveTextContent('Manucure');
    expect(mine).toHaveAttribute('href', '/client/schedule');
  });

  it('shows English service names in English', async () => {
    mockFetch(200, schedule);

    renderPage('en');

    expect(await screen.findByRole('link', { name: /browse\.status\.MINE/ })).toHaveTextContent('Manicure');
  });

  it('cannot book from the timetable itself; booking is a link to /book', async () => {
    mockFetch(200, schedule);

    const { container } = renderPage();
    await screen.findByRole('region', { name: /10/ });

    expect(container.querySelectorAll('.tt-start')).toHaveLength(0);
    expect(screen.getByRole('link', { name: 'browse.bookLink' })).toHaveAttribute('href', '/book');
  });

  it('says when the salon is closed all day', async () => {
    mockFetch(200, { ...schedule, timeSlots: [slot('08:00', 'CLOSED')] });

    renderPage();

    expect(await screen.findByRole('list', { name: 'browse.closedAllDay' })).toBeInTheDocument();
  });

  it('switches to the day view and moves between days', async () => {
    const user = userEvent.setup();
    const fetchMock = mockFetch(200, schedule);

    renderPage();
    await screen.findByRole('region', { name: /10/ });

    await user.click(screen.getByRole('button', { name: 'browse.views.day' }));
    await screen.findByRole('region', { name: /10/ });
    expect(fetchMock.mock.calls.at(-1)?.[0]).toMatch(/view=day$/);
    expect(screen.getByRole('button', { name: 'browse.views.day' })).toHaveAttribute('aria-pressed', 'true');

    const before = new URL(fetchMock.mock.calls.at(-1)?.[0] as string, 'http://x').searchParams.get('date')!;
    await user.click(screen.getByRole('button', { name: 'browse.next.day' }));
    await screen.findByRole('region', { name: /10/ });
    const after = new URL(fetchMock.mock.calls.at(-1)?.[0] as string, 'http://x').searchParams.get('date')!;

    expect(new Date(after).getTime() - new Date(before).getTime()).toBe(24 * 60 * 60 * 1000);
  });

  it('opens a day from its heading', async () => {
    const user = userEvent.setup();
    const fetchMock = mockFetch(200, schedule);

    renderPage('en');
    const heading = await screen.findByRole('heading', { level: 2 });

    await user.click(within(heading).getByRole('button'));

    await screen.findByRole('region', { name: /10/ });
    expect(fetchMock.mock.calls.at(-1)?.[0]).toMatch(/date=2030-12-10&view=day$/);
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
});
