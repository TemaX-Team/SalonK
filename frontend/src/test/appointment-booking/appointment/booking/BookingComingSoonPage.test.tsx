import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { I18nextProvider } from 'react-i18next';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { routes } from '@/app/Router';
import { expectNoAxeViolations } from '@/test/axe';
import { createTestI18n } from '@/test/i18nTestInstance';

// Approved departure: Browse Services links to booking, but booking itself is
// US-1.3 (Sprint 2). Until then /book shows a "coming soon" page (Figma
// Placeholder Block pattern).

vi.mock('@/pages/appointment-booking/service/servicesApi', async importOriginal => {
  const actual =
    await importOriginal<typeof import('@/pages/appointment-booking/service/servicesApi')>();
  return { ...actual, getServices: vi.fn().mockResolvedValue([]) };
});

async function renderApp(path: string, language = 'fr') {
  const i18n = await createTestI18n(language);
  const router = createMemoryRouter(routes, { initialEntries: [path] });

  const view = render(
    <I18nextProvider i18n={i18n}>
      <RouterProvider router={router} />
    </I18nextProvider>
  );

  return { ...view, router };
}

describe('Booking coming-soon page', () => {
  it('BK1: /book says online booking is coming soon and how to book meanwhile', async () => {
    await renderApp('/book?serviceId=1');

    const main = screen.getByRole('main');
    expect(
      within(main).getByRole('heading', { level: 1, name: 'Prendre rendez-vous' })
    ).toBeInTheDocument();
    expect(
      within(main).getByRole('heading', { level: 2, name: 'Bientôt disponible' })
    ).toBeInTheDocument();
    expect(
      within(main).getByText(/La réservation en ligne arrive bientôt\./)
    ).toBeInTheDocument();
    expect(
      within(main).getByRole('link', { name: '(450) 688-4008' })
    ).toHaveAttribute('href', 'tel:+14506884008');
    expect(screen.getByRole('banner')).toBeInTheDocument();
    expect(screen.getByRole('contentinfo')).toBeInTheDocument();
  });

  it('BK2: is shown in English when English is selected', async () => {
    await renderApp('/book', 'en');

    const main = screen.getByRole('main');
    expect(
      within(main).getByRole('heading', { level: 1, name: 'Book appointment' })
    ).toBeInTheDocument();
    expect(
      within(main).getByRole('heading', { level: 2, name: 'Coming soon' })
    ).toBeInTheDocument();
    expect(within(main).getByText(/Online booking is coming soon\./)).toBeInTheDocument();
  });

  it('BK3: leads back to the services', async () => {
    const user = userEvent.setup();
    const { router } = await renderApp('/book');

    await user.click(
      within(screen.getByRole('main')).getByRole('link', { name: 'Retour aux services' })
    );

    expect(router.state.location.pathname).toBe('/services');
  });

  it('BK4: has no WCAG 2.1 A/AA violations', async () => {
    const { container } = await renderApp('/book');
    screen.getByRole('heading', { level: 1, name: 'Prendre rendez-vous' });

    await expectNoAxeViolations(container);
  });
});
