import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { AuthContext, type AuthState } from '@/auth/AuthContext';
import BookAppointmentPage from '@/pages/appointment-booking/appointment/booking/BookAppointmentPage';

vi.mock('react-i18next', () => ({
  useTranslation: vi.fn(),
}));

const clientAuth: AuthState = {
  isLoading: false,
  isAuthenticated: true,
  role: 'Client',
  getAccessToken: () => Promise.resolve('client-token'),
};

const services = [
  { serviceId: 1, nameFr: 'Manucure', nameEn: 'Manicure', descriptionFr: null, descriptionEn: null, duration: 45, price: 50 },
  { serviceId: 2, nameFr: 'Pédicure', nameEn: 'Pedicure', descriptionFr: null, descriptionEn: null, duration: 60, price: 65 },
];

// Tuesday 8 January 2030 (always in the future), 09:00–12:00 in 15-minute slots.
function slots(status: (time: string) => string) {
  const result = [];
  for (let minute = 9 * 60; minute < 12 * 60; minute += 15) {
    const time = (m: number) =>
      `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
    result.push({
      startTime: `2030-01-08T${time(minute)}:00-05:00`,
      endTime: `2030-01-08T${time(minute + 15)}:00-05:00`,
      status: status(time(minute)),
      appointmentId: null,
    });
  }
  return result;
}

const schedule = {
  startDate: '2030-01-07',
  endDate: '2030-01-13',
  // 10:30–11:00 is taken by someone else.
  timeSlots: slots(time => (time === '10:30' || time === '10:45' ? 'UNAVAILABLE' : 'AVAILABLE')),
  myAppointments: [],
};

const booked = {
  appointmentId: '100',
  startTime: '2030-01-08T09:00:00-05:00',
  endTime: '2030-01-08T09:45:00-05:00',
  durationMinutes: 45,
  totalPrice: 50,
  status: 'Booked',
  services: [{ serviceId: '1', nameFr: 'Manucure', nameEn: 'Manicure', durationMinutes: 45, price: 50 }],
  notes: null,
  confirmationSent: true,
};

// What the backend would accept: every free slot, unless a test says otherwise.
const allFreeStarts = schedule.timeSlots
  .filter(slot => slot.status === 'AVAILABLE')
  .map(slot => slot.startTime);

function mockApi(
  post: { status: number; body: unknown } = { status: 201, body: booked },
  bookableStarts: string[] = allFreeStarts,
) {
  const fetchMock = vi.fn().mockImplementation((url: string, init?: RequestInit) => {
    let status = 200;
    let body: unknown = schedule;

    if (url.endsWith('/api/v1/services')) {
      body = services;
    } else if (url.includes('/bookable-starts?')) {
      body = { startTimes: bookableStarts };
    } else if (/\/clients\/me$/.test(url)) {
      body = { clientId: '42' };
    } else if (/\/api\/v2\/clients(\?|$)/.test(url)) {
      body = ownerClients;
    } else if (init?.method === 'POST') {
      ({ status, body } = post);
    }

    return Promise.resolve(
      new Response(JSON.stringify(body), {
        status,
        headers: { 'Content-Type': 'application/json' },
      }),
    );
  });

  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

const ownerClients = [
  { clientId: '7', fullName: 'Shirley Temple', email: 'shirley@email.com', phoneNumber: '514-555-0107' },
  { clientId: '8', fullName: 'Drag Race', email: 'drag@email.com', phoneNumber: '514-555-0108' },
];

const ownerAuth: AuthState = { ...clientAuth, role: 'Owner' };

function renderPage(url = '/book', language = 'en', auth: AuthState = clientAuth) {
  vi.mocked(useTranslation).mockReturnValue({
    t: (key: string, options?: Record<string, unknown>) =>
      options && 'count' in options ? `${key}:${String(options.count)}` : key,
    i18n: { language },
  } as unknown as ReturnType<typeof useTranslation>);

  return render(
    <MemoryRouter initialEntries={[url]}>
      <AuthContext.Provider value={auth}>
        <BookAppointmentPage />
      </AuthContext.Provider>
    </MemoryRouter>,
  );
}

function startButtons() {
  return screen.queryAllByRole('button', { name: 'timetable.pick' });
}

describe('BookAppointmentPage (SLK-27)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('asks for services before showing times', async () => {
    mockApi();
    renderPage();

    expect(await screen.findByRole('checkbox', { name: /Manicure/ })).not.toBeChecked();
    expect(screen.getByText('book.time.pickServicesFirst')).toBeInTheDocument();
    expect(screen.getByText('book.review.pickTimeFirst')).toBeInTheDocument();
  });

  it('ticks a service when its whole card is clicked (PR #18 review)', async () => {
    const user = userEvent.setup();
    mockApi();
    renderPage();

    const checkbox = await screen.findByRole('checkbox', { name: /Manicure/ });
    const card = checkbox.closest('label');
    expect(card).toHaveClass('book-service-card');

    await user.click(card!);

    expect(checkbox).toBeChecked();
  });

  it('preselects the service from ?serviceId=', async () => {
    mockApi();
    renderPage('/book?serviceId=2');

    expect(await screen.findByRole('checkbox', { name: /Pedicure/ })).toBeChecked();
    expect(screen.getByRole('checkbox', { name: /Manicure/ })).not.toBeChecked();
  });

  it('only offers start times where every chosen service fits', async () => {
    const user = userEvent.setup();
    mockApi();
    renderPage();

    await user.click(await screen.findByRole('checkbox', { name: /Manicure/ }));
    await screen.findByRole('region', { name: /8/ });

    // 45 minutes: 09:00–09:45 fit before 10:30; 11:00–11:15 fit before noon.
    const times = startButtons().map(b => b.textContent);
    expect(times).toEqual(['09:00', '09:15', '09:30', '09:45', '11:00', '11:15']);

    // With the pedicure too (105 minutes), no free stretch is long enough.
    await user.click(screen.getByRole('checkbox', { name: /Pedicure/ }));
    expect(startButtons()).toHaveLength(0);
  });

  it('only offers times the backend accepts (e.g. the chair is free)', async () => {
    const user = userEvent.setup();
    // The backend says 09:15 can't be booked (an artist has the only chair).
    const fetchMock = mockApi(undefined, allFreeStarts.filter(t => !t.includes('T09:15')));
    renderPage();

    await user.click(await screen.findByRole('checkbox', { name: /Manicure/ }));
    await screen.findByRole('region', { name: /8/ });

    await vi.waitFor(() =>
      expect(startButtons().map(b => b.textContent)).toEqual(['09:00', '09:30', '09:45', '11:00', '11:15']),
    );
    const url = fetchMock.mock.calls
      .map(([u]) => u as string)
      .find(u => u.includes('/bookable-starts?'));
    expect(url).toMatch(/\/clients\/42\/appointments\/bookable-starts\?date=\d{4}-\d{2}-\d{2}&view=week&serviceIds=1$/);
  });

  it('shows the details and total price before confirmation', async () => {
    const user = userEvent.setup();
    mockApi();
    renderPage();

    await user.click(await screen.findByRole('checkbox', { name: /Manicure/ }));
    await screen.findByRole('region', { name: /8/ });
    await user.click(startButtons()[0]);

    expect(startButtons()[0]).toHaveAttribute('aria-pressed', 'true');
    const review = screen.getByRole('region', { name: 'book.review.title' });
    expect(review).toHaveTextContent('09:00 – 09:45');
    expect(review).toHaveTextContent('Manicure');
    // Each service shows its duration; the price is only in the total
    // (review comments on PR #18): a whole number, no "$" and no ",00".
    expect(review).toHaveTextContent('Manicurebook.minutes:45');
    expect(review).toHaveTextContent('book.review.total50');
    expect(review).not.toHaveTextContent('50.00');
    expect(review).not.toHaveTextContent('$');
    expect(within(review).getByRole('button', { name: 'book.review.confirm' })).toBeEnabled();
  });

  it('shows the chosen time as one block that can move by 15 minutes', async () => {
    const user = userEvent.setup();
    mockApi();
    renderPage();

    await user.click(await screen.findByRole('checkbox', { name: /Manicure/ }));
    await screen.findByRole('region', { name: /8/ });
    await user.click(startButtons()[0]);

    // 09:00–09:45 is one block: the 09:15 and 09:30 rows it covers are gone.
    expect(startButtons().map(b => b.textContent)).not.toContain('09:15');
    expect(screen.queryByRole('button', { name: 'timetable.earlier' })).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'timetable.later' }));

    const review = screen.getByRole('region', { name: 'book.review.title' });
    expect(review).toHaveTextContent('09:15 – 10:00');
  });

  it('books the appointment and shows the confirmation', async () => {
    const user = userEvent.setup();
    const fetchMock = mockApi();
    renderPage();

    await user.click(await screen.findByRole('checkbox', { name: /Manicure/ }));
    await screen.findByRole('region', { name: /8/ });
    await user.click(startButtons()[0]);
    await user.type(screen.getByLabelText('book.review.notes'), 'Short nails');
    await user.click(screen.getByRole('button', { name: 'book.review.confirm' }));

    expect(
      await screen.findByRole('heading', { level: 1, name: 'book.confirmed.title' }),
    ).toHaveFocus();
    expect(screen.getByRole('status')).toHaveTextContent('book.confirmed.sent');
    expect(screen.getByRole('link', { name: 'book.confirmed.viewSchedule' })).toHaveAttribute(
      'href',
      '/client/available-schedule',
    );

    const [url, init] = fetchMock.mock.calls.find(
      ([, options]) => (options as RequestInit | undefined)?.method === 'POST',
    ) as [string, RequestInit];
    expect(url).toMatch(/\/api\/v1\/clients\/42\/appointments$/);
    expect(JSON.parse(init.body as string)).toEqual({
      serviceIds: ['1'],
      startTime: '2030-01-08T09:00:00-05:00',
      notes: 'Short nails',
    });
  });

  it('asks for another time when the slot was just taken', async () => {
    const user = userEvent.setup();
    mockApi({ status: 409, body: { code: 'TIME_UNAVAILABLE' } });
    renderPage();

    await user.click(await screen.findByRole('checkbox', { name: /Manicure/ }));
    await screen.findByRole('region', { name: /8/ });
    await user.click(startButtons()[0]);
    await user.click(screen.getByRole('button', { name: 'book.review.confirm' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('book.errors.TIME_UNAVAILABLE');
    expect(screen.getByText('book.review.pickTimeFirst')).toBeInTheDocument();
  });

  it('lets a client book another appointment after booking one', async () => {
    const user = userEvent.setup();
    mockApi();
    renderPage();

    await user.click(await screen.findByRole('checkbox', { name: /Manicure/ }));
    await screen.findByRole('region', { name: /8/ });
    await user.click(startButtons()[0]);
    await user.click(screen.getByRole('button', { name: 'book.review.confirm' }));
    await user.click(await screen.findByRole('button', { name: 'book.confirmed.another' }));

    expect(await screen.findByRole('checkbox', { name: /Manicure/ })).not.toBeChecked();
    expect(screen.getByRole('heading', { level: 1, name: 'book.title' })).toBeInTheDocument();
  });

  describe('owner booking for a client', () => {
    it('asks which client first, then books for that client', async () => {
      const user = userEvent.setup();
      const fetchMock = mockApi();
      renderPage('/book', 'en', ownerAuth);

      expect(screen.getByText('book.time.pickClientFirst')).toBeInTheDocument();

      await user.click(await screen.findByRole('button', { name: /Shirley Temple/ }));
      expect(screen.getByRole('button', { name: 'book.client.change' })).toBeInTheDocument();

      await user.click(await screen.findByRole('checkbox', { name: /Manicure/ }));
      await screen.findByRole('region', { name: /8/ });
      await user.click(startButtons()[0]);

      const review = screen.getByRole('region', { name: 'book.review.title' });
      expect(review).toHaveTextContent('Shirley Temple');

      await user.click(screen.getByRole('button', { name: 'book.review.confirm' }));
      expect(
        await screen.findByRole('heading', { level: 1, name: 'book.confirmed.title' }),
      ).toBeInTheDocument();

      const urls = fetchMock.mock.calls.map(([u]) => u as string);
      // Never asks for "my" client profile: the owner has none.
      expect(urls.some(u => /\/clients\/me$/.test(u))).toBe(false);
      expect(urls.some(u => /\/clients\/7\/appointments\?date=/.test(u))).toBe(true);
      expect(urls.some(u => u.includes('/clients/7/appointments/bookable-starts?'))).toBe(true);

      const [postUrl] = fetchMock.mock.calls.find(
        ([, options]) => (options as RequestInit | undefined)?.method === 'POST',
      ) as [string, RequestInit];
      expect(postUrl).toMatch(/\/api\/v1\/clients\/7\/appointments$/);

      // The client-only links are not offered to the owner.
      expect(screen.queryByRole('link', { name: 'book.confirmed.myAppointments' })).not.toBeInTheDocument();
      expect(screen.getByRole('link', { name: 'book.confirmed.ownerSchedule' })).toHaveAttribute(
        'href',
        '/owner/schedule',
      );
    });

    it('lets the owner change the client', async () => {
      const user = userEvent.setup();
      mockApi();
      renderPage('/book', 'en', ownerAuth);

      await user.click(await screen.findByRole('button', { name: /Shirley Temple/ }));
      await user.click(screen.getByRole('button', { name: 'book.client.change' }));

      expect(await screen.findByRole('button', { name: /Drag Race/ })).toBeInTheDocument();
      expect(screen.getByText('book.time.pickClientFirst')).toBeInTheDocument();
    });
  });
});
