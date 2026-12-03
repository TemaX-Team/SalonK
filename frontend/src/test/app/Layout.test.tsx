import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { I18nextProvider } from 'react-i18next';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { routes } from '@/app/Router';
import { getServices, type SalonService } from '@/shared/api/servicesApi';
import { expectNoAxeViolations } from '@/test/axe';
import { createTestI18n } from '@/test/i18nTestInstance';

// US-12.1: "There is a navbar and a footer to navigate through tabs"
// (Table 8-12, p.126; footer contents per decision D8).

vi.mock('@/shared/api/servicesApi', async importOriginal => {
  const actual =
    await importOriginal<typeof import('@/shared/api/servicesApi')>();
  return { ...actual, getServices: vi.fn(), getServiceDetails: vi.fn() };
});

const services: SalonService[] = [
  {
    serviceId: 1,
    nameFr: 'Maquillage complet',
    nameEn: 'Full makeup',
    descriptionFr: 'Maquillage pour toute occasion',
    descriptionEn: 'Makeup for any occasion',
    duration: 60,
    price: 45,
  },
];

async function renderApp(path: string) {
  const i18n = await createTestI18n('fr');
  const router = createMemoryRouter(routes, { initialEntries: [path] });

  return render(
    <I18nextProvider i18n={i18n}>
      <RouterProvider router={router} />
    </I18nextProvider>
  );
}

describe('Services page layout', () => {
  beforeEach(() => {
    vi.mocked(getServices).mockReset();
    vi.mocked(getServices).mockResolvedValue(services);
  });

  it('F7a: the services page has a navbar and a footer', async () => {
    await renderApp('/services');

    await screen.findByRole('heading', { level: 1, name: 'Nos services' });
    expect(screen.getByRole('banner')).toBeInTheDocument();
    expect(screen.getByRole('contentinfo')).toBeInTheDocument();
  });

  it('F7b: the navbar Services tab opens the services page', async () => {
    const user = userEvent.setup();
    await renderApp('/');

    const navbar = screen.getByRole('banner');
    await user.click(within(navbar).getByRole('link', { name: 'Services' }));

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Nos services' })
    ).toBeInTheDocument();
  });

  it('F7c: the footer offers the same tabs and its Services tab opens the services page', async () => {
    const user = userEvent.setup();
    await renderApp('/');

    const footerNav = within(screen.getByRole('contentinfo')).getByRole(
      'navigation',
      { name: 'Navigation du pied de page' }
    );
    expect(
      within(footerNav).getByRole('link', { name: 'Accueil' })
    ).toHaveAttribute('href', '/');
    expect(
      within(footerNav).getByRole('link', { name: 'Services' })
    ).toHaveAttribute('href', '/services');

    await user.click(within(footerNav).getByRole('link', { name: 'Services' }));

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Nos services' })
    ).toBeInTheDocument();
  });

  it('F11c: the full services page (navbar, content, footer) has no WCAG 2.1 A/AA violations', async () => {
    const { container } = await renderApp('/services');
    await screen.findByRole('list', { name: 'Nos services' });

    await expectNoAxeViolations(container);
  });
});
