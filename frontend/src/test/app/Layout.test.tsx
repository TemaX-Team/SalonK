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

    await screen.findByRole('heading', { level: 1, name: 'Services' });
    expect(screen.getByRole('banner')).toBeInTheDocument();
    expect(screen.getByRole('contentinfo')).toBeInTheDocument();
  });

  it('F7b: the navbar Services tab opens the services page', async () => {
    const user = userEvent.setup();
    await renderApp('/');

    const navbar = screen.getByRole('banner');
    await user.click(within(navbar).getByRole('link', { name: 'Services' }));

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Services' })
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
      await screen.findByRole('heading', { level: 1, name: 'Services' })
    ).toBeInTheDocument();
  });

  it('N1: the navbar marks Services as the current tab on the services page', async () => {
    await renderApp('/services');
    await screen.findByRole('list', { name: 'Services' });

    const navbar = screen.getByRole('banner');
    expect(
      within(navbar).getByRole('link', { name: 'Services' })
    ).toHaveAttribute('aria-current', 'page');
    expect(
      within(navbar).getByRole('link', { name: 'Accueil' })
    ).not.toHaveAttribute('aria-current');
  });

  it('FT1: the footer shows the salon details from the Figma footer, in French', async () => {
    await renderApp('/services');
    const footer = screen.getByRole('contentinfo');

    expect(
      within(footer).getByText('Maquillage, cils et sourcils à Laval depuis 2005.')
    ).toBeInTheDocument();
    expect(
      within(footer).getByRole('heading', { name: 'Nous visiter' })
    ).toBeInTheDocument();
    expect(within(footer).getByText('1966 Boul. le Corbusier')).toBeInTheDocument();
    expect(within(footer).getByText('Laval, QC H7S 2K1')).toBeInTheDocument();
    expect(
      within(footer).getByRole('link', { name: '(450) 688-4008' })
    ).toHaveAttribute('href', 'tel:+14506884008');
    expect(
      within(footer).getByRole('link', { name: 'info@kelly-sue.com' })
    ).toHaveAttribute('href', 'mailto:info@kelly-sue.com');
    expect(
      within(footer).getByRole('heading', { name: "Heures d'ouverture" })
    ).toBeInTheDocument();
    expect(within(footer).getByText('Mar–ven : 9 h – 18 h')).toBeInTheDocument();
    expect(within(footer).getByText('Sam : 9 h – 15 h')).toBeInTheDocument();
    expect(
      within(footer).getByRole('link', { name: 'Instagram' })
    ).toHaveAttribute('href', 'https://www.instagram.com/kelly_suemakeup/');
    expect(
      within(footer).getByRole('link', { name: 'Facebook' })
    ).toHaveAttribute('href', 'https://www.facebook.com/Kellysuemakeup/');
    expect(
      within(footer).getByText(/^© \d{4} Maquillage Kelly-Sue\. Tous droits réservés\.$/)
    ).toBeInTheDocument();
  });

  it('FT2: the footer details switch to English with the language toggle', async () => {
    const user = userEvent.setup();
    await renderApp('/services');

    await user.click(
      within(screen.getByRole('banner')).getByRole('button', { name: 'EN' })
    );

    const footer = screen.getByRole('contentinfo');
    expect(
      await within(footer).findByText('Makeup, lashes & brows in Laval since 2005.')
    ).toBeInTheDocument();
    expect(within(footer).getByRole('heading', { name: 'Visit us' })).toBeInTheDocument();
    expect(within(footer).getByRole('heading', { name: 'Hours' })).toBeInTheDocument();
    expect(within(footer).getByText('Tue–Fri 9:00–18:00')).toBeInTheDocument();
    expect(
      within(footer).getByText(/^© \d{4} Maquillage Kelly-Sue\. All rights reserved\.$/)
    ).toBeInTheDocument();
  });

  it('F11c: the full services page (navbar, content, footer) has no WCAG 2.1 A/AA violations', async () => {
    const { container } = await renderApp('/services');
    await screen.findByRole('list', { name: 'Services' });

    await expectNoAxeViolations(container);
  });
});
