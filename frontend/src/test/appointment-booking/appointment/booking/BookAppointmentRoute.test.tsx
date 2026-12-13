import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { I18nextProvider } from 'react-i18next';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { routes } from '@/app/Router';
import { AuthContext, type AuthState } from '@/auth/AuthContext';
import { expectNoAxeViolations } from '@/test/axe';
import { createTestI18n } from '@/test/i18nTestInstance';

// SLK-27: /book (reached from a service's "Prendre rendez-vous" button) is the
// booking page. It replaces the earlier "coming soon" placeholder.

vi.mock('@/pages/appointment-booking/service/servicesApi', async importOriginal => {
  const actual =
    await importOriginal<typeof import('@/pages/appointment-booking/service/servicesApi')>();
  return {
    ...actual,
    getServices: vi.fn().mockResolvedValue([
      { serviceId: 1, nameFr: 'Manucure', nameEn: 'Manicure', descriptionFr: null, descriptionEn: null, duration: 45, price: 50 },
    ]),
  };
});

const clientAuth: AuthState = {
  isLoading: false,
  isAuthenticated: true,
  role: 'Client',
  getAccessToken: () => Promise.resolve('client-token'),
};

const schedule = {
  startDate: '2030-01-07',
  endDate: '2030-01-13',
  timeSlots: [
    ['09:00', '09:15'], ['09:15', '09:30'], ['09:30', '09:45'], ['09:45', '10:00'],
  ].map(([start, end]) => ({
    startTime: `2030-01-08T${start}:00-05:00`,
    endTime: `2030-01-08T${end}:00-05:00`,
    status: 'AVAILABLE',
    appointmentId: null,
  })),
  myAppointments: [],
};

function stubApi() {
  vi.stubGlobal(
    'fetch',
    vi.fn().mockImplementation((url: string) =>
      Promise.resolve(
        new Response(
          JSON.stringify(
            /\/clients\/me$/.test(url)
              ? { clientId: '42' }
              : url.includes('/bookable-starts?')
                ? { startTimes: schedule.timeSlots.map(slot => slot.startTime) }
                : schedule,
          ),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        ),
      ),
    ),
  );
}

async function renderApp(path: string, language = 'fr', auth?: AuthState) {
  const i18n = await createTestI18n(language);
  const router = createMemoryRouter(routes, { initialEntries: [path] });

  const app = (
    <I18nextProvider i18n={i18n}>
      <RouterProvider router={router} />
    </I18nextProvider>
  );

  return render(
    auth ? <AuthContext.Provider value={auth}>{app}</AuthContext.Provider> : app,
  );
}

describe('Book appointment route (SLK-27)', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('BK1: a signed-out visitor is invited to create an account or sign in', async () => {
    await renderApp('/book?serviceId=1');

    const main = screen.getByRole('main');
    expect(
      within(main).getByRole('heading', { level: 1, name: 'Prendre rendez-vous' }),
    ).toBeInTheDocument();
    expect(
      within(main).getByText('Pour prendre rendez-vous en ligne, il vous faut un compte client.'),
    ).toBeInTheDocument();
    expect(within(main).getByRole('button', { name: 'Créer un compte' })).toBeInTheDocument();
    expect(within(main).getByRole('button', { name: 'Se connecter' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Accès refusé' })).not.toBeInTheDocument();
  });

  it('BK1b: an artist is refused', async () => {
    await renderApp('/book', 'fr', { ...clientAuth, role: 'Artist' });

    expect(await screen.findByRole('heading', { name: 'Accès refusé' })).toBeInTheDocument();
  });

  it('BK2: a client sees the booking steps in French, with the service preselected', async () => {
    stubApi();
    await renderApp('/book?serviceId=1', 'fr', clientAuth);

    const main = screen.getByRole('main');
    expect(
      within(main).getByRole('heading', { level: 1, name: 'Prendre rendez-vous' }),
    ).toBeInTheDocument();
    expect(await within(main).findByRole('checkbox', { name: /Manucure/ })).toBeChecked();
    expect(
      within(main).getByRole('heading', { level: 2, name: "2. Choisissez l'heure" }),
    ).toBeInTheDocument();
  });

  it('BK3: is shown in English when English is selected', async () => {
    stubApi();
    await renderApp('/book', 'en', clientAuth);

    const main = screen.getByRole('main');
    expect(
      within(main).getByRole('heading', { level: 1, name: 'Book an appointment' }),
    ).toBeInTheDocument();
    expect(
      within(main).getByRole('heading', { level: 2, name: '1. Choose your services' }),
    ).toBeInTheDocument();
  });

  it('BK4: has no WCAG 2.1 A/AA violations with a time picked', async () => {
    const user = userEvent.setup();
    stubApi();
    const { container } = await renderApp('/book?serviceId=1', 'fr', clientAuth);

    const start = await screen.findByRole('button', { name: /^Choisir le .* à 09:00$/ });
    await user.click(start);
    expect(screen.getByRole('button', { name: 'Confirmer le rendez-vous' })).toBeInTheDocument();

    await expectNoAxeViolations(container);
  });
});
