import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { AuthContext, type AuthState } from '@/auth/AuthContext';
import BookAppointmentPage from '@/pages/appointment-booking/appointment/booking/BookAppointmentPage';
import WaiverSigningStep from '@/pages/client-management/waiver/client/WaiverSigningStep';

// Fill out waiver: when a selected service requires waivers, the client signs them
// while booking, before confirming. The signing step itself is tested in
// WaiverSigningStep.test.tsx; here it is a stand-in that reports "all signed".

vi.mock('react-i18next', () => ({
  useTranslation: vi.fn(),
}));

vi.mock('@/pages/client-management/waiver/client/WaiverSigningStep', () => ({
  default: vi.fn(({ onReadyChange }: { onReadyChange?: (ready: boolean) => void }) => (
    <button type="button" onClick={() => onReadyChange?.(true)}>
      stand-in: sign every waiver
    </button>
  )),
}));

const clientAuth: AuthState = {
  isLoading: false,
  isAuthenticated: true,
  role: 'Client',
  getAccessToken: () => Promise.resolve('client-token'),
};

const ownerAuth: AuthState = { ...clientAuth, role: 'Owner' };

const lashWaiver = { waiverId: 3, titleFr: 'Extensions de cils', titleEn: 'Eyelash extensions' };

const services = [
  { serviceId: 1, nameFr: 'Manucure', nameEn: 'Manicure', descriptionFr: null, descriptionEn: null, duration: 45, price: 50, waivers: [] },
  {
    serviceId: 3,
    nameFr: 'Extensions de cils',
    nameEn: 'Lash extensions',
    descriptionFr: null,
    descriptionEn: null,
    duration: 60,
    price: 120,
    waivers: [lashWaiver],
  },
];

// Tuesday 8 January 2030 (always in the future), 09:00–12:00, all free.
const timeSlots = Array.from({ length: 12 }, (_, i) => {
  const time = (m: number) =>
    `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
  const minute = 9 * 60 + i * 15;
  return {
    startTime: `2030-01-08T${time(minute)}:00-05:00`,
    endTime: `2030-01-08T${time(minute + 15)}:00-05:00`,
    status: 'AVAILABLE',
    appointmentId: null,
  };
});

const schedule = { startDate: '2030-01-07', endDate: '2030-01-13', timeSlots, myAppointments: [] };

const booked = {
  appointmentId: '100',
  startTime: '2030-01-08T09:00:00-05:00',
  endTime: '2030-01-08T10:00:00-05:00',
  durationMinutes: 60,
  totalPrice: 120,
  status: 'Booked',
  services: [{ serviceId: '3', nameFr: 'Extensions de cils', nameEn: 'Lash extensions', durationMinutes: 60, price: 120 }],
  notes: null,
  confirmationSent: true,
};

const ownerClients = [
  { clientId: '7', fullName: 'Shirley Temple', email: 'shirley@email.com', phoneNumber: '514-555-0107' },
];

function mockApi(post: { status: number; body: unknown } = { status: 201, body: booked }) {
  const fetchMock = vi.fn().mockImplementation((url: string, init?: RequestInit) => {
    let status = 200;
    let body: unknown = schedule;

    if (url.endsWith('/api/v1/services')) {
      body = services;
    } else if (url.includes('/bookable-starts?')) {
      body = { startTimes: timeSlots.map(slot => slot.startTime) };
    } else if (/\/clients\/me$/.test(url)) {
      body = { clientId: '42' };
    } else if (/\/api\/v2\/clients(\?|$)/.test(url)) {
      body = ownerClients;
    } else if (init?.method === 'POST') {
      ({ status, body } = post);
    }

    return Promise.resolve(
      new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } }),
    );
  });

  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

function bookingPosts(fetchMock: ReturnType<typeof mockApi>) {
  return fetchMock.mock.calls.filter(
    ([url, options]) =>
      (options as RequestInit | undefined)?.method === 'POST' && /\/appointments$/.test(url as string),
  );
}

function renderPage(auth: AuthState = clientAuth) {
  vi.mocked(useTranslation).mockReturnValue({
    t: (key: string, options?: Record<string, unknown>) =>
      options && 'count' in options ? `${key}:${String(options.count)}` : key,
    i18n: { language: 'en' },
  } as unknown as ReturnType<typeof useTranslation>);

  return render(
    <MemoryRouter initialEntries={['/book']}>
      <AuthContext.Provider value={auth}>
        <BookAppointmentPage />
      </AuthContext.Provider>
    </MemoryRouter>,
  );
}

async function pickServiceAndTime(user: ReturnType<typeof userEvent.setup>, service: RegExp) {
  await user.click(await screen.findByRole('checkbox', { name: service }));
  await screen.findByRole('region', { name: /8/ });
  await user.click(screen.getAllByRole('button', { name: 'timetable.pick' })[0]);
}

describe('BookAppointmentPage: waivers to sign', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('has no waiver step when the chosen services require none', async () => {
    const user = userEvent.setup();
    const fetchMock = mockApi();
    renderPage();

    await pickServiceAndTime(user, /Manicure/);

    expect(screen.queryByRole('region', { name: 'book.waivers.title' })).not.toBeInTheDocument();
    expect(WaiverSigningStep).not.toHaveBeenCalled();
    await user.click(screen.getByRole('button', { name: 'book.review.confirm' }));
    expect(await screen.findByRole('heading', { level: 1, name: 'book.confirmed.title' })).toBeInTheDocument();
    expect(bookingPosts(fetchMock)).toHaveLength(1);
  });

  it('shows the waivers to sign for the chosen services', async () => {
    const user = userEvent.setup();
    mockApi();
    renderPage();

    await user.click(await screen.findByRole('checkbox', { name: /Manicure/ }));
    await user.click(screen.getByRole('checkbox', { name: /Lash extensions/ }));

    const step = await screen.findByRole('region', { name: 'book.waivers.title' });
    expect(within(step).getByRole('heading', { level: 2, name: 'book.waivers.title' })).toBeInTheDocument();
    expect(vi.mocked(WaiverSigningStep).mock.lastCall?.[0]).toEqual(
      expect.objectContaining({ serviceIds: [1, 3] }),
    );
  });

  it('does not book until every waiver is signed, says why and moves focus to the waivers', async () => {
    const user = userEvent.setup();
    const fetchMock = mockApi();
    renderPage();

    await pickServiceAndTime(user, /Lash extensions/);
    await user.click(screen.getByRole('button', { name: 'book.review.confirm' }));

    expect(screen.getByRole('alert')).toHaveTextContent('book.waivers.signFirst');
    expect(screen.getByRole('heading', { level: 2, name: 'book.waivers.title' })).toHaveFocus();
    expect(bookingPosts(fetchMock)).toHaveLength(0);
  });

  it('books once every waiver is signed', async () => {
    const user = userEvent.setup();
    const fetchMock = mockApi();
    renderPage();

    await pickServiceAndTime(user, /Lash extensions/);
    await user.click(screen.getByRole('button', { name: 'stand-in: sign every waiver' }));
    await user.click(screen.getByRole('button', { name: 'book.review.confirm' }));

    expect(await screen.findByRole('heading', { level: 1, name: 'book.confirmed.title' })).toBeInTheDocument();
    const [[url, init]] = bookingPosts(fetchMock) as [string, RequestInit][];
    expect(url).toMatch(/\/api\/v1\/clients\/42\/appointments$/);
    expect(JSON.parse(init.body as string).serviceIds).toEqual(['3']);
  });

  // The backend checks again: e.g. the owner saved a new version meanwhile.
  it('explains when the backend refuses because a waiver is not signed', async () => {
    const user = userEvent.setup();
    mockApi({ status: 400, body: { code: 'WAIVERS_NOT_SIGNED' } });
    renderPage();

    await pickServiceAndTime(user, /Lash extensions/);
    await user.click(screen.getByRole('button', { name: 'stand-in: sign every waiver' }));
    await user.click(screen.getByRole('button', { name: 'book.review.confirm' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('book.errors.WAIVERS_NOT_SIGNED');
  });

  // The owner books by phone: the client signs later, from their profile.
  it('for the owner, lists the waivers the client will sign and books without them', async () => {
    const user = userEvent.setup();
    const fetchMock = mockApi();
    renderPage(ownerAuth);

    await user.click(await screen.findByRole('button', { name: /Shirley Temple/ }));
    await pickServiceAndTime(user, /Lash extensions/);

    const step = screen.getByRole('region', { name: 'book.waivers.title' });
    expect(within(step).getByText('waivers.ownerNotice')).toBeInTheDocument();
    expect(within(step).getByText('Eyelash extensions')).toBeInTheDocument();
    expect(WaiverSigningStep).not.toHaveBeenCalled();
    // The owner has no waivers of their own to sign.
    expect(fetchMock.mock.calls.some(([url]) => (url as string).includes('/api/v1/waivers/required'))).toBe(false);

    await user.click(screen.getByRole('button', { name: 'book.review.confirm' }));
    expect(await screen.findByRole('heading', { level: 1, name: 'book.confirmed.title' })).toBeInTheDocument();
    expect(bookingPosts(fetchMock)).toHaveLength(1);
  });
});
