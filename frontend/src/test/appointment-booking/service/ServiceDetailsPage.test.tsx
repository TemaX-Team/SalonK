import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { I18nextProvider } from 'react-i18next';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import ServiceDetailsPage from '@/pages/appointment-booking/service/ServiceDetailsPage';
import {
  getServiceDetails,
  ServiceNotFoundError,
  type SalonService,
} from '@/pages/appointment-booking/service/servicesApi';
import { expectNoAxeViolations } from '@/test/axe';
import { createTestI18n } from '@/test/i18nTestInstance';

// US-12.1: "clients can select a service to view more details" and
// "unavailable services cannot be booked" (Table 8-12, p.126; decision D5).

vi.mock('@/pages/appointment-booking/service/servicesApi', async importOriginal => {
  const actual =
    await importOriginal<typeof import('@/pages/appointment-booking/service/servicesApi')>();
  return { ...actual, getServices: vi.fn(), getServiceDetails: vi.fn() };
});

const makeup: SalonService = {
  serviceId: 1,
  nameFr: 'Maquillage complet',
  nameEn: 'Full makeup',
  descriptionFr: 'Maquillage pour toute occasion',
  descriptionEn: 'Makeup for any occasion',
  duration: 60,
  price: 45,
};

const lashWaiver = { waiverId: 3, titleFr: 'Extensions de cils', titleEn: 'Eyelash extensions' };
const allergyWaiver = {
  waiverId: 5,
  titleFr: 'Allergies et consentement',
  titleEn: 'Allergies and consent',
};

async function renderDetailsPage(serviceId = '1', language = 'fr') {
  const i18n = await createTestI18n(language);
  const router = createMemoryRouter(
    [
      { path: '/services', element: <p>services-list-route</p> },
      { path: '/services/:serviceId', element: <ServiceDetailsPage /> },
    ],
    { initialEntries: [`/services/${serviceId}`] }
  );

  const view = render(
    <I18nextProvider i18n={i18n}>
      <RouterProvider router={router} />
    </I18nextProvider>
  );

  return { ...view, i18n };
}

describe('ServiceDetailsPage', () => {
  beforeEach(() => {
    vi.mocked(getServiceDetails).mockReset();
  });

  it('F5: shows the name, description, price and duration of the selected service', async () => {
    vi.mocked(getServiceDetails).mockResolvedValue(makeup);

    await renderDetailsPage('1');

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Maquillage complet' })
    ).toBeInTheDocument();
    expect(screen.getByText('Maquillage pour toute occasion')).toBeInTheDocument();
    expect(screen.getByText('Prix')).toBeInTheDocument();
    // "45,00 $" uses a no-break space, which Testing Library normalises to a space.
    expect(screen.getByText('45,00 $')).toBeInTheDocument();
    expect(screen.getByText('Durée')).toBeInTheDocument();
    expect(screen.getByText('60 min')).toBeInTheDocument();
    expect(getServiceDetails).toHaveBeenCalledWith('1');
  });

  it('F17: an available service offers a Book appointment button that starts booking for it', async () => {
    vi.mocked(getServiceDetails).mockResolvedValue(makeup);

    await renderDetailsPage('1');

    expect(
      await screen.findByRole('link', { name: 'Prendre rendez-vous' })
    ).toHaveAttribute('href', '/book?serviceId=1');
  });

  it('F5b: lets the client go back to the catalogue', async () => {
    vi.mocked(getServiceDetails).mockResolvedValue(makeup);
    const user = userEvent.setup();
    await renderDetailsPage('1');

    await user.click(
      await screen.findByRole('link', { name: 'Retour aux services' })
    );

    expect(await screen.findByText('services-list-route')).toBeInTheDocument();
  });

  it('F6: an unavailable service is reported and offers no way to book it', async () => {
    vi.mocked(getServiceDetails).mockRejectedValue(new ServiceNotFoundError('2'));

    await renderDetailsPage('2');

    expect(
      await screen.findByRole('heading', {
        level: 1,
        name: 'Service non disponible',
      })
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        "Ce service n'est pas disponible. Veuillez choisir un autre service."
      )
    ).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: 'Retour aux services' })
    ).toBeInTheDocument();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
    expect(
      screen.queryByRole('link', { name: /réserv|rendez-vous|book/i })
    ).not.toBeInTheDocument();
  });

  it('F6b: shows an error message when the service cannot be loaded', async () => {
    vi.mocked(getServiceDetails).mockRejectedValue(new Error('network'));

    await renderDetailsPage('1');

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Impossible de charger ce service. Veuillez réessayer plus tard.'
    );
  });

  it('F9b: shows the details, including the service name and description, in English when English is selected', async () => {
    vi.mocked(getServiceDetails).mockResolvedValue(makeup);

    await renderDetailsPage('1', 'en');

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Full makeup' })
    ).toBeInTheDocument();
    expect(screen.getByText('Makeup for any occasion')).toBeInTheDocument();
    expect(screen.queryByText('Maquillage complet')).not.toBeInTheDocument();
    expect(screen.getByText('Price')).toBeInTheDocument();
    expect(screen.getByText('$45.00')).toBeInTheDocument();
    expect(screen.getByText('Duration')).toBeInTheDocument();
    expect(screen.getByText('60 min')).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: 'Back to services' })
    ).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: 'Book appointment' })
    ).toHaveAttribute('href', '/book?serviceId=1');
  });

  it('F14: shows no description when the service has none in the current language', async () => {
    vi.mocked(getServiceDetails).mockResolvedValue({
      ...makeup,
      descriptionFr: null,
    });

    await renderDetailsPage('1');

    const heading = await screen.findByRole('heading', {
      level: 1,
      name: 'Maquillage complet',
    });
    expect(screen.queryByText('Makeup for any occasion')).not.toBeInTheDocument();
    // No empty description paragraph: the price and duration follow the name directly.
    expect(heading.nextElementSibling?.tagName).toBe('DL');
    expect(screen.getByText('45,00 $')).toBeInTheDocument();
  });

  // PR #10 review (approved by the user): a picture placeholder beside the
  // details, like the service cards, and the way back placed before them.
  it('F18: shows a decorative picture placeholder for the service, hidden from assistive technology', async () => {
    vi.mocked(getServiceDetails).mockResolvedValue(makeup);

    await renderDetailsPage('1');

    await screen.findByRole('heading', { level: 1, name: 'Maquillage complet' });
    const placeholder = screen.getByTestId('service-picture-placeholder');
    expect(placeholder).toHaveAttribute('aria-hidden', 'true');
  });

  it('F18b: an unavailable service shows no picture placeholder', async () => {
    vi.mocked(getServiceDetails).mockRejectedValue(new ServiceNotFoundError('2'));

    await renderDetailsPage('2');

    await screen.findByRole('heading', { level: 1, name: 'Service non disponible' });
    expect(
      screen.queryByTestId('service-picture-placeholder')
    ).not.toBeInTheDocument();
  });

  it('F19: the way back to the services comes before the service details', async () => {
    vi.mocked(getServiceDetails).mockResolvedValue(makeup);

    await renderDetailsPage('1');

    const heading = await screen.findByRole('heading', {
      level: 1,
      name: 'Maquillage complet',
    });
    const back = screen.getByRole('link', { name: 'Retour aux services' });
    expect(
      back.compareDocumentPosition(heading) & Node.DOCUMENT_POSITION_FOLLOWING
    ).toBeTruthy();
  });

  // Assign waiver to service: the client knows before booking that a waiver must be signed.
  it('F20: tells the client which waiver they will need to sign', async () => {
    vi.mocked(getServiceDetails).mockResolvedValue({ ...makeup, waivers: [lashWaiver] });

    await renderDetailsPage('1');

    const notice = await screen.findByRole('note', { name: 'Décharge requise' });
    expect(notice).toHaveTextContent(
      'Vous devrez signer la décharge « Extensions de cils » avant ce service.'
    );
    const book = screen.getByRole('link', { name: 'Prendre rendez-vous' });
    expect(notice.compareDocumentPosition(book) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('F20b: names every waiver when the service requires several', async () => {
    vi.mocked(getServiceDetails).mockResolvedValue({
      ...makeup,
      waivers: [lashWaiver, allergyWaiver],
    });

    await renderDetailsPage('1');

    expect(await screen.findByRole('note', { name: 'Décharges requises' })).toHaveTextContent(
      'Vous devrez signer ces décharges avant ce service : Extensions de cils, Allergies et consentement.'
    );
  });

  it('F20c: tells the client about the waiver in English', async () => {
    vi.mocked(getServiceDetails).mockResolvedValue({ ...makeup, waivers: [lashWaiver] });

    await renderDetailsPage('1', 'en');

    expect(await screen.findByRole('note', { name: 'Waiver required' })).toHaveTextContent(
      'You will need to sign the “Eyelash extensions” waiver before this service.'
    );
  });

  it.each([
    ['no waivers', []],
    ['no waiver information', undefined],
  ])('F20d: shows no waiver notice for a service with %s', async (_, waivers) => {
    vi.mocked(getServiceDetails).mockResolvedValue({ ...makeup, waivers });

    await renderDetailsPage('1');

    await screen.findByRole('heading', { level: 1, name: 'Maquillage complet' });
    expect(screen.queryByRole('note')).not.toBeInTheDocument();
  });

  it('F11b: details and unavailable views have no WCAG 2.1 A/AA violations', async () => {
    vi.mocked(getServiceDetails).mockResolvedValueOnce({ ...makeup, waivers: [lashWaiver] });
    const details = await renderDetailsPage('1');
    await screen.findByRole('heading', { level: 1, name: 'Maquillage complet' });
    await expectNoAxeViolations(details.container);
    details.unmount();

    vi.mocked(getServiceDetails).mockRejectedValueOnce(
      new ServiceNotFoundError('2')
    );
    const unavailable = await renderDetailsPage('2');
    await screen.findByRole('heading', {
      level: 1,
      name: 'Service non disponible',
    });
    await expectNoAxeViolations(unavailable.container);
  });
});
