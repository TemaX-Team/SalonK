import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { I18nextProvider } from 'react-i18next';
import {
  createMemoryRouter,
  RouterProvider,
  useParams,
} from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import ServicesPage from '@/pages/appointment-booking/service/ServicesPage';
import { getServices, type SalonService } from '@/pages/appointment-booking/service/servicesApi';
import { expectNoAxeViolations } from '@/test/axe';
import { createTestI18n } from '@/test/i18nTestInstance';

// US-12.1 Browse Services (Table 8-12, p.126) - services catalogue page.

vi.mock('@/pages/appointment-booking/service/servicesApi', async importOriginal => {
  const actual =
    await importOriginal<typeof import('@/pages/appointment-booking/service/servicesApi')>();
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
  {
    serviceId: 2,
    nameFr: 'Pose de cils',
    nameEn: 'Lash extensions',
    descriptionFr: 'Extensions classiques',
    descriptionEn: 'Classic extensions',
    duration: 120,
    price: 150.5,
  },
  {
    serviceId: 3,
    nameFr: 'Rehaussement de cils',
    nameEn: 'Lash lift',
    descriptionFr: 'Rehaussement et teinture',
    descriptionEn: 'Lift and tint',
    duration: 75,
    price: 90,
  },
];

function DetailsRouteMarker() {
  const { serviceId } = useParams();
  return <p>details:{serviceId}</p>;
}

async function renderServicesPage(language = 'fr') {
  const i18n = await createTestI18n(language);
  const router = createMemoryRouter(
    [
      { path: '/services', element: <ServicesPage /> },
      { path: '/services/:serviceId', element: <DetailsRouteMarker /> },
    ],
    { initialEntries: ['/services'] }
  );

  const view = render(
    <I18nextProvider i18n={i18n}>
      <RouterProvider router={router} />
    </I18nextProvider>
  );

  return { ...view, i18n };
}

describe('ServicesPage', () => {
  beforeEach(() => {
    vi.mocked(getServices).mockReset();
  });

  it('F1: lists every available service with its name, description and price', async () => {
    vi.mocked(getServices).mockResolvedValue(services);

    await renderServicesPage();

    const catalogue = await screen.findByRole('list', { name: 'Services' });
    const items = within(catalogue).getAllByRole('listitem');
    expect(items).toHaveLength(3);

    const lashes = items[1];
    expect(
      within(lashes).getByRole('heading', { level: 2, name: 'Pose de cils' })
    ).toBeInTheDocument();
    expect(within(lashes).getByText('Extensions classiques')).toBeInTheDocument();
    // Testing Library normalises the no-break space of "150,50 $" in the DOM to a
    // regular space; the exact characters are checked in formatPrice.test.ts.
    expect(within(lashes).getByText('150,50 $')).toBeInTheDocument();
  });

  it('F2: tells the client when no services are available', async () => {
    vi.mocked(getServices).mockResolvedValue([]);

    await renderServicesPage();

    expect(
      await screen.findByText("Aucun service n'est disponible pour le moment.")
    ).toBeInTheDocument();
    expect(screen.queryByRole('list')).not.toBeInTheDocument();
  });

  it('F3: shows an error message when the catalogue cannot be loaded', async () => {
    vi.mocked(getServices).mockRejectedValue(new Error('network'));

    await renderServicesPage();

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Impossible de charger les services. Veuillez réessayer plus tard.'
    );
  });

  it('F3b: announces that the catalogue is loading', async () => {
    vi.mocked(getServices).mockReturnValue(new Promise(() => {}));

    await renderServicesPage();

    expect(screen.getByRole('status')).toHaveTextContent(
      'Chargement des services…'
    );
  });

  it('F4: selecting a service opens its details', async () => {
    vi.mocked(getServices).mockResolvedValue(services);
    const user = userEvent.setup();
    await renderServicesPage();

    await user.click(await screen.findByRole('link', { name: 'Pose de cils' }));

    expect(await screen.findByText('details:2')).toBeInTheDocument();
  });

  it('F8: is displayed in French first, with the Figma page hero', async () => {
    vi.mocked(getServices).mockResolvedValue(services);

    await renderServicesPage();

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Services' })
    ).toBeInTheDocument();
    expect(screen.getByText('Maquillage Kelly-Sue')).toBeInTheDocument();
    expect(
      screen.getByText(
        'Découvrez tous nos services de maquillage, de cils et de sourcils, avec leurs prix.'
      )
    ).toBeInTheDocument();
    expect(await screen.findByText('45,00 $')).toBeInTheDocument();
  });

  it('F18: the page header offers a Book appointment button', async () => {
    vi.mocked(getServices).mockResolvedValue(services);

    await renderServicesPage();

    expect(
      await screen.findByRole('link', { name: 'Prendre rendez-vous' })
    ).toHaveAttribute('href', '/book');
  });

  it('F16: each service card also shows its duration (Figma service card)', async () => {
    vi.mocked(getServices).mockResolvedValue(services);

    await renderServicesPage();

    const catalogue = await screen.findByRole('list', { name: 'Services' });
    const lashes = within(catalogue).getAllByRole('listitem')[1];
    expect(within(lashes).getByText('120 min')).toBeInTheDocument();
  });

  it('F9: switches the page and the service content to English without reloading the catalogue', async () => {
    vi.mocked(getServices).mockResolvedValue(services);
    const { i18n } = await renderServicesPage();
    await screen.findByRole('list', { name: 'Services' });

    await act(async () => {
      await i18n.changeLanguage('en');
    });

    expect(
      screen.getByText('Browse every makeup, lash and brow service with prices.')
    ).toBeInTheDocument();
    expect(screen.getByText('$45.00')).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { level: 2, name: 'Lash extensions' })
    ).toBeInTheDocument();
    expect(screen.getByText('Classic extensions')).toBeInTheDocument();
    expect(screen.queryByText('Pose de cils')).not.toBeInTheDocument();
    expect(getServices).toHaveBeenCalledTimes(1);
  });

  it('F13: shows no description for a service that has none in the current language', async () => {
    vi.mocked(getServices).mockResolvedValue([
      { ...services[0], descriptionFr: null, descriptionEn: 'Makeup for any occasion' },
    ]);

    await renderServicesPage();

    const catalogue = await screen.findByRole('list', { name: 'Services' });
    const item = within(catalogue).getByRole('listitem');
    expect(within(item).getByRole('heading', { level: 2 })).toHaveTextContent(
      'Maquillage complet'
    );
    expect(within(item).queryByText('Makeup for any occasion')).not.toBeInTheDocument();
    // Only the price paragraph remains: no empty description is rendered.
    const paragraphs = item.querySelectorAll('p');
    expect(paragraphs).toHaveLength(1);
    expect(paragraphs[0]).toHaveTextContent('45,00 $');
  });

  it('F11: has no WCAG 2.1 A/AA violations and a single page heading', async () => {
    vi.mocked(getServices).mockResolvedValue(services);
    const { container } = await renderServicesPage();
    await screen.findByRole('list', { name: 'Services' });

    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    await expectNoAxeViolations(container);
  });

  it('F12: a service can be opened with the keyboard alone', async () => {
    vi.mocked(getServices).mockResolvedValue(services);
    const user = userEvent.setup();
    await renderServicesPage();
    const firstService = await screen.findByRole('link', {
      name: 'Maquillage complet',
    });

    // The header's Book appointment button comes first, then the services.
    await user.tab();
    expect(
      screen.getByRole('link', { name: 'Prendre rendez-vous' })
    ).toHaveFocus();
    await user.tab();
    expect(firstService).toHaveFocus();
    await user.keyboard('{Enter}');

    expect(await screen.findByText('details:1')).toBeInTheDocument();
  });
});
