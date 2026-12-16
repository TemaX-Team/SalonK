import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { I18nextProvider } from 'react-i18next';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { routes } from '@/app/Router';
import { AuthContext, type AuthState } from '@/auth/AuthContext';
import { ROLES, type Role } from '@/auth/roles';
import {
  createService,
  getOwnerServices,
  RESOURCE_TYPES,
  type SalonService,
} from '@/pages/appointment-booking/service/servicesApi';
import { getWaivers, type Waiver } from '@/pages/client-management/waiver/waiversApi';
import { expectNoAxeViolations } from '@/test/axe';
import { createTestI18n } from '@/test/i18nTestInstance';

// Add Service: the Owner sees the salon's services and adds a new one (FR/EN).

vi.mock('@/pages/appointment-booking/service/servicesApi', async importOriginal => {
  const actual =
    await importOriginal<typeof import('@/pages/appointment-booking/service/servicesApi')>();
  return { ...actual, getOwnerServices: vi.fn(), createService: vi.fn() };
});

vi.mock('@/pages/client-management/waiver/waiversApi', async importOriginal => {
  const actual =
    await importOriginal<typeof import('@/pages/client-management/waiver/waiversApi')>();
  return { ...actual, getWaivers: vi.fn() };
});

const lashWaiver: Waiver = {
  waiverId: 3,
  active: true,
  versionNumber: 2,
  titleFr: 'Extensions de cils',
  titleEn: 'Eyelash extensions',
  bodyFr: 'Je comprends les risques.',
  bodyEn: 'I understand the risks.',
  createdAt: '2026-12-01T12:00:00Z',
  updatedAt: '2026-12-10T12:00:00Z',
};

const allergyWaiver: Waiver = {
  ...lashWaiver,
  waiverId: 5,
  versionNumber: 1,
  titleFr: 'Allergies et consentement',
  titleEn: 'Allergies and consent',
};

const serviceWaiver = { waiverId: 3, titleFr: 'Extensions de cils', titleEn: 'Eyelash extensions' };

const makeup: SalonService = {
  serviceId: 1,
  nameFr: 'Maquillage complet',
  nameEn: 'Full makeup',
  descriptionFr: 'Maquillage pour toute occasion',
  descriptionEn: 'Makeup for any occasion',
  duration: 60,
  price: 45,
};

const lashes: SalonService = {
  serviceId: 2,
  nameFr: 'Pose de cils',
  nameEn: 'Lash extensions',
  descriptionFr: null,
  descriptionEn: null,
  duration: 90,
  price: 120.5,
};

function signedInAs(role: Role): AuthState {
  return {
    isLoading: false,
    isAuthenticated: true,
    role,
    getAccessToken: () => Promise.resolve('token'),
  };
}

async function renderPage(language = 'fr', role: Role = ROLES.Owner) {
  const i18n = await createTestI18n(language);
  const router = createMemoryRouter(routes, { initialEntries: ['/owner/services'] });

  return render(
    <I18nextProvider i18n={i18n}>
      <AuthContext.Provider value={signedInAs(role)}>
        <RouterProvider router={router} />
      </AuthContext.Provider>
    </I18nextProvider>
  );
}

async function openForm(user: ReturnType<typeof userEvent.setup>) {
  await user.click(await screen.findByRole('button', { name: 'Ajouter un service' }));
  return screen.getByRole('form', { name: 'Nouveau service' });
}

async function fillValidForm(user: ReturnType<typeof userEvent.setup>) {
  await user.type(screen.getByLabelText(/Nom \(français\)/), 'Pose de cils');
  await user.type(screen.getByLabelText(/Nom \(anglais\)/), 'Lash extensions');
  await user.type(screen.getByLabelText('Description (anglais)'), 'Classic extensions');
  await user.type(screen.getByLabelText(/Durée \(minutes\)/), '90');
  await user.type(screen.getByLabelText(/Prix \(\$\)/), '120,50');
  await user.click(screen.getByRole('checkbox', { name: 'Lit' }));
}

describe('OwnerServices', () => {
  beforeEach(() => {
    vi.mocked(getOwnerServices).mockReset();
    vi.mocked(createService).mockReset();
    vi.mocked(getWaivers).mockReset();
  });

  it('lists the current services in French and marks Services in the sidebar', async () => {
    vi.mocked(getOwnerServices).mockResolvedValue([makeup]);

    await renderPage();

    expect(await screen.findByRole('heading', { level: 1, name: 'Services' })).toBeInTheDocument();
    const list = await screen.findByRole('list', { name: 'Services offerts' });
    expect(within(list).getByText('Maquillage complet')).toBeInTheDocument();
    expect(within(list).getByText('60 min')).toBeInTheDocument();
    expect(within(list).getByText(/45,00\s\$/)).toBeInTheDocument();
    expect(screen.getByText('Espace propriétaire')).toBeInTheDocument();

    const sidebar = screen.getByRole('navigation', { name: 'Outils du propriétaire' });
    expect(within(sidebar).getByRole('link', { name: 'Services' })).toHaveAttribute(
      'aria-current',
      'page'
    );
  });

  it('lists the services in English', async () => {
    vi.mocked(getOwnerServices).mockResolvedValue([makeup]);

    await renderPage('en');

    const list = await screen.findByRole('list', { name: 'Current services' });
    expect(within(list).getByText('Full makeup')).toBeInTheDocument();
    expect(within(list).getByText('60 min')).toBeInTheDocument();
    expect(within(list).getByText('$45.00')).toBeInTheDocument();
    expect(within(list).getByText('Makeup for any occasion')).toBeInTheDocument();
    expect(screen.getByText('Owner workspace')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Add a service' })).toBeInTheDocument();
  });

  it('shows every service in one list, with Add at the top', async () => {
    vi.mocked(getOwnerServices).mockResolvedValue([makeup, lashes]);

    await renderPage();

    const list = await screen.findByRole('list', { name: 'Services offerts' });
    expect(within(list).getAllByRole('listitem')).toHaveLength(2);
    expect(within(list).getByText('Maquillage pour toute occasion')).toBeInTheDocument();
    expect(screen.getAllByRole('list', { name: 'Services offerts' })).toHaveLength(1);

    const add = screen.getByRole('button', { name: 'Ajouter un service' });
    expect(add.compareDocumentPosition(list) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('opens the form above the list', async () => {
    const user = userEvent.setup();
    vi.mocked(getOwnerServices).mockResolvedValue([makeup]);
    await renderPage();

    const form = await openForm(user);

    const list = screen.getByRole('list', { name: 'Services offerts' });
    expect(form.compareDocumentPosition(list) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('says so when there are no services yet', async () => {
    vi.mocked(getOwnerServices).mockResolvedValue([]);

    await renderPage();

    expect(await screen.findByText("Aucun service pour l'instant.")).toBeInTheDocument();
  });

  it('shows an error when the services cannot be loaded', async () => {
    vi.mocked(getOwnerServices).mockRejectedValue(new Error('HTTP 500'));

    await renderPage();

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Impossible de charger les services. Veuillez réessayer plus tard.'
    );
  });

  it('adds a service and shows it in the list', async () => {
    const user = userEvent.setup();
    vi.mocked(getOwnerServices).mockResolvedValue([makeup]);
    vi.mocked(createService).mockResolvedValue(lashes);
    await renderPage();

    await openForm(user);
    await fillValidForm(user);
    await user.click(screen.getByRole('button', { name: 'Enregistrer le service' }));

    expect(createService).toHaveBeenCalledWith({
      nameFr: 'Pose de cils',
      nameEn: 'Lash extensions',
      descriptionFr: null,
      descriptionEn: 'Classic extensions',
      duration: 90,
      price: 120.5,
      resourcesNeeded: [RESOURCE_TYPES.Bed],
      waiverIds: [],
    });
    expect(await screen.findByRole('status')).toHaveTextContent(
      'Le service « Pose de cils » a été ajouté.'
    );
    const list = screen.getByRole('list', { name: 'Services offerts' });
    expect(within(list).getByText('Pose de cils')).toBeInTheDocument();
    expect(screen.queryByRole('form', { name: 'Nouveau service' })).not.toBeInTheDocument();
  });

  it('adds the first service when the list was empty', async () => {
    const user = userEvent.setup();
    vi.mocked(getOwnerServices).mockResolvedValue([]);
    vi.mocked(createService).mockResolvedValue(lashes);
    await renderPage();

    await openForm(user);
    await fillValidForm(user);
    await user.click(screen.getByRole('button', { name: 'Enregistrer le service' }));

    const list = await screen.findByRole('list', { name: 'Services offerts' });
    expect(within(list).getByText('Pose de cils')).toBeInTheDocument();
    expect(screen.queryByText("Aucun service pour l'instant.")).not.toBeInTheDocument();
  });

  it('can untick a resource before saving', async () => {
    const user = userEvent.setup();
    vi.mocked(getOwnerServices).mockResolvedValue([]);
    vi.mocked(createService).mockResolvedValue(lashes);
    await renderPage();

    await openForm(user);
    await fillValidForm(user);
    await user.click(screen.getByRole('checkbox', { name: 'Chaise' }));
    await user.click(screen.getByRole('checkbox', { name: 'Lit' }));
    await user.click(screen.getByRole('button', { name: 'Enregistrer le service' }));

    expect(createService).toHaveBeenCalledWith(
      expect.objectContaining({ resourcesNeeded: [RESOURCE_TYPES.Chair] })
    );
  });

  it('tells the owner, before they type, that durations go in 15-minute steps', async () => {
    const user = userEvent.setup();
    vi.mocked(getOwnerServices).mockResolvedValue([]);
    await renderPage();

    await openForm(user);

    expect(screen.getByText("Par tranches de 15 minutes (15, 30, 45…), jusqu'à 1440.")).toBeVisible();
    const duration = screen.getByLabelText(/Durée \(minutes\)/);
    expect(duration).toHaveAccessibleDescription(
      "Par tranches de 15 minutes (15, 30, 45…), jusqu'à 1440."
    );
    expect(duration).toHaveAttribute('type', 'number');
    expect(duration).toHaveAttribute('step', '15');
    expect(duration).toHaveAttribute('min', '15');
    expect(duration).toHaveAttribute('max', '1440');
  });

  it('shows the 15-minute hint in English', async () => {
    const user = userEvent.setup();
    vi.mocked(getOwnerServices).mockResolvedValue([]);
    await renderPage('en');

    await user.click(await screen.findByRole('button', { name: 'Add a service' }));

    expect(screen.getByLabelText(/Duration \(minutes\)/)).toHaveAccessibleDescription(
      'In 15-minute steps (15, 30, 45…), up to 1440.'
    );
  });

  it('explains what is missing and does not save an incomplete service', async () => {
    const user = userEvent.setup();
    vi.mocked(getOwnerServices).mockResolvedValue([makeup]);
    await renderPage();

    await openForm(user);
    await user.type(screen.getByLabelText(/Durée \(minutes\)/), '50');
    await user.type(screen.getByLabelText(/Prix \(\$\)/), '4.999');
    await user.click(screen.getByRole('button', { name: 'Enregistrer le service' }));

    const nameFr = screen.getByLabelText(/Nom \(français\)/);
    expect(nameFr).toHaveAttribute('aria-invalid', 'true');
    expect(nameFr).toHaveAccessibleDescription('Ce champ est obligatoire.');
    expect(nameFr).toHaveFocus();
    expect(screen.getByLabelText(/Durée \(minutes\)/)).toHaveAccessibleDescription(
      "Par tranches de 15 minutes (15, 30, 45…), jusqu'à 1440. " +
        'Entrez une durée par tranches de 15 minutes, entre 15 et 1440 minutes.'
    );
    expect(screen.getByLabelText(/Prix \(\$\)/)).toHaveAccessibleDescription(
      'Entrez un prix entre 0 et 99 999 999,99 $, avec au plus deux décimales.'
    );
    expect(createService).not.toHaveBeenCalled();
  });

  it('shows the length limit when a name is too long', async () => {
    const user = userEvent.setup();
    vi.mocked(getOwnerServices).mockResolvedValue([]);
    await renderPage('en');

    await user.click(await screen.findByRole('button', { name: 'Add a service' }));
    const nameEn = screen.getByLabelText(/Name \(English\)/);
    await user.click(nameEn);
    await user.paste('a'.repeat(151));
    await user.click(screen.getByRole('button', { name: 'Save service' }));

    expect(nameEn).toHaveAccessibleDescription('Use at most 150 characters.');
  });

  it('clears a field error once that field is changed', async () => {
    const user = userEvent.setup();
    vi.mocked(getOwnerServices).mockResolvedValue([]);
    await renderPage();

    await openForm(user);
    await user.click(screen.getByRole('button', { name: 'Enregistrer le service' }));
    const nameFr = screen.getByLabelText(/Nom \(français\)/);
    expect(nameFr).toHaveAttribute('aria-invalid', 'true');

    await user.type(nameFr, 'M');

    expect(nameFr).not.toHaveAttribute('aria-invalid');
  });

  it('keeps the form filled in and shows an error when saving fails', async () => {
    const user = userEvent.setup();
    vi.mocked(getOwnerServices).mockResolvedValue([makeup]);
    vi.mocked(createService).mockRejectedValue(new Error('Failed to create service (HTTP 500).'));
    await renderPage();

    await openForm(user);
    await fillValidForm(user);
    await user.click(screen.getByRole('button', { name: 'Enregistrer le service' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      "Impossible d'ajouter le service. Veuillez réessayer."
    );
    expect(screen.getByLabelText(/Nom \(français\)/)).toHaveValue('Pose de cils');
    expect(screen.getByRole('button', { name: 'Enregistrer le service' })).toBeEnabled();
  });

  it('disables saving while the service is being saved', async () => {
    const user = userEvent.setup();
    vi.mocked(getOwnerServices).mockResolvedValue([]);
    let finish: (service: SalonService) => void = () => {};
    vi.mocked(createService).mockReturnValue(
      new Promise<SalonService>(resolve => {
        finish = resolve;
      })
    );
    await renderPage();

    await openForm(user);
    await fillValidForm(user);
    await user.click(screen.getByRole('button', { name: 'Enregistrer le service' }));

    expect(screen.getByRole('button', { name: 'Enregistrement…' })).toBeDisabled();
    finish(lashes);
    expect(await screen.findByRole('status')).toHaveTextContent('Pose de cils');
  });

  it('has an Add photo button that is not available yet', async () => {
    const user = userEvent.setup();
    vi.mocked(getOwnerServices).mockResolvedValue([]);
    await renderPage();

    await openForm(user);
    const photo = screen.getByRole('button', { name: 'Ajouter une photo' });
    expect(photo).toHaveAttribute('aria-disabled', 'true');
    expect(photo).toHaveAccessibleDescription('Bientôt disponible');

    await user.click(photo);

    expect(createService).not.toHaveBeenCalled();
    expect(screen.getByRole('form', { name: 'Nouveau service' })).toBeInTheDocument();
  });

  it('shows the photo placeholder in English', async () => {
    const user = userEvent.setup();
    vi.mocked(getOwnerServices).mockResolvedValue([]);
    await renderPage('en');

    await user.click(await screen.findByRole('button', { name: 'Add a service' }));

    expect(screen.getByRole('button', { name: 'Add a photo' })).toHaveAccessibleDescription(
      'Coming soon'
    );
  });

  // Assign waiver to service: the owner chooses which waivers a client must sign.
  it('lists the waivers to choose from only when the service requires one', async () => {
    const user = userEvent.setup();
    vi.mocked(getOwnerServices).mockResolvedValue([]);
    vi.mocked(getWaivers).mockResolvedValue([lashWaiver, allergyWaiver]);
    await renderPage();

    await openForm(user);
    const needsWaiver = screen.getByRole('checkbox', { name: 'Ce service nécessite une décharge' });
    expect(needsWaiver).not.toBeChecked();
    expect(screen.queryByRole('group', { name: 'Décharges à faire signer' })).not.toBeInTheDocument();
    expect(getWaivers).not.toHaveBeenCalled();

    await user.click(needsWaiver);

    const choices = await screen.findByRole('group', { name: 'Décharges à faire signer' });
    expect(within(choices).getByRole('checkbox', { name: 'Extensions de cils' })).not.toBeChecked();
    expect(within(choices).getByRole('checkbox', { name: 'Allergies et consentement' })).not.toBeChecked();
    expect(screen.queryByRole('button', { name: 'Assigner une décharge' })).not.toBeInTheDocument();

    await user.click(needsWaiver);

    expect(screen.queryByRole('group', { name: 'Décharges à faire signer' })).not.toBeInTheDocument();
  });

  it('sends the waivers the owner chose', async () => {
    const user = userEvent.setup();
    vi.mocked(getOwnerServices).mockResolvedValue([]);
    vi.mocked(getWaivers).mockResolvedValue([lashWaiver, allergyWaiver]);
    vi.mocked(createService).mockResolvedValue({ ...lashes, waivers: [serviceWaiver] });
    await renderPage();

    await openForm(user);
    await fillValidForm(user);
    await user.click(screen.getByRole('checkbox', { name: 'Ce service nécessite une décharge' }));
    await user.click(await screen.findByRole('checkbox', { name: 'Allergies et consentement' }));
    await user.click(screen.getByRole('checkbox', { name: 'Extensions de cils' }));
    await user.click(screen.getByRole('checkbox', { name: 'Allergies et consentement' }));
    await user.click(screen.getByRole('button', { name: 'Enregistrer le service' }));

    expect(createService).toHaveBeenCalledWith(expect.objectContaining({ waiverIds: [3] }));
    const list = await screen.findByRole('list', { name: 'Services offerts' });
    expect(within(list).getByText('Décharges requises : Extensions de cils')).toBeInTheDocument();
  });

  it('asks the owner to choose a waiver and saves nothing until they do', async () => {
    const user = userEvent.setup();
    vi.mocked(getOwnerServices).mockResolvedValue([]);
    vi.mocked(getWaivers).mockResolvedValue([lashWaiver]);
    await renderPage();

    await openForm(user);
    await fillValidForm(user);
    await user.click(screen.getByRole('checkbox', { name: 'Ce service nécessite une décharge' }));
    await screen.findByRole('checkbox', { name: 'Extensions de cils' });
    await user.click(screen.getByRole('button', { name: 'Enregistrer le service' }));

    const choices = screen.getByRole('group', { name: 'Décharges à faire signer' });
    expect(choices).toHaveAccessibleDescription('Choisissez au moins une décharge.');
    expect(screen.getByRole('checkbox', { name: 'Extensions de cils' })).toHaveFocus();
    expect(createService).not.toHaveBeenCalled();

    await user.click(screen.getByRole('checkbox', { name: 'Extensions de cils' }));

    expect(screen.queryByText('Choisissez au moins une décharge.')).not.toBeInTheDocument();
  });

  it('focuses the "requires a waiver" box when no waiver can be chosen', async () => {
    const user = userEvent.setup();
    vi.mocked(getOwnerServices).mockResolvedValue([]);
    vi.mocked(getWaivers).mockResolvedValue([]);
    await renderPage();

    await openForm(user);
    await fillValidForm(user);
    await user.click(screen.getByRole('checkbox', { name: 'Ce service nécessite une décharge' }));
    await screen.findByText("Aucune décharge pour l'instant.");
    await user.click(screen.getByRole('button', { name: 'Enregistrer le service' }));

    expect(screen.getByRole('checkbox', { name: 'Ce service nécessite une décharge' })).toHaveFocus();
    expect(screen.getByText('Choisissez au moins une décharge.')).toBeInTheDocument();
    expect(createService).not.toHaveBeenCalled();
  });

  it('points to the Waivers page when there are no waivers yet', async () => {
    const user = userEvent.setup();
    vi.mocked(getOwnerServices).mockResolvedValue([]);
    vi.mocked(getWaivers).mockResolvedValue([]);
    await renderPage();

    await openForm(user);
    await user.click(screen.getByRole('checkbox', { name: 'Ce service nécessite une décharge' }));

    expect(await screen.findByText("Aucune décharge pour l'instant.")).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Ajouter une décharge' })).toHaveAttribute(
      'href',
      '/owner/waivers'
    );
  });

  it('shows a loading message, then an error when the waivers cannot be loaded', async () => {
    const user = userEvent.setup();
    vi.mocked(getOwnerServices).mockResolvedValue([]);
    let fail: (reason: Error) => void = () => {};
    vi.mocked(getWaivers).mockReturnValue(new Promise((_, reject) => { fail = reject; }));
    await renderPage();

    await openForm(user);
    await user.click(screen.getByRole('checkbox', { name: 'Ce service nécessite une décharge' }));
    expect(screen.getByText('Chargement des décharges…')).toBeInTheDocument();

    fail(new Error('offline'));

    expect(await screen.findByText(
      'Impossible de charger les décharges. Veuillez réessayer plus tard.'
    )).toBeInTheDocument();
  });

  it('lists the waivers in English', async () => {
    const user = userEvent.setup();
    vi.mocked(getOwnerServices).mockResolvedValue([{ ...makeup, waivers: [serviceWaiver] }]);
    vi.mocked(getWaivers).mockResolvedValue([lashWaiver]);
    await renderPage('en');

    await user.click(await screen.findByRole('button', { name: 'Add a service' }));
    await user.click(screen.getByRole('checkbox', { name: 'This service requires a waiver' }));

    const choices = await screen.findByRole('group', { name: 'Waivers to sign' });
    expect(within(choices).getByRole('checkbox', { name: 'Eyelash extensions' })).toBeInTheDocument();
    const list = screen.getByRole('list', { name: 'Current services' });
    expect(within(list).getByText('Required waivers: Eyelash extensions')).toBeInTheDocument();
  });

  it('cancelling also clears the waiver choice, and the waivers load only once', async () => {
    const user = userEvent.setup();
    vi.mocked(getOwnerServices).mockResolvedValue([]);
    vi.mocked(getWaivers).mockResolvedValue([lashWaiver]);
    await renderPage();

    await openForm(user);
    await user.click(screen.getByRole('checkbox', { name: 'Ce service nécessite une décharge' }));
    await user.click(await screen.findByRole('checkbox', { name: 'Extensions de cils' }));
    await user.click(screen.getByRole('button', { name: 'Annuler' }));
    await openForm(user);

    const needsWaiver = screen.getByRole('checkbox', { name: 'Ce service nécessite une décharge' });
    expect(needsWaiver).not.toBeChecked();
    await user.click(needsWaiver);
    expect(await screen.findByRole('checkbox', { name: 'Extensions de cils' })).not.toBeChecked();
    expect(getWaivers).toHaveBeenCalledTimes(1);
  });

  it('shows no waiver line on a service that requires none', async () => {
    vi.mocked(getOwnerServices).mockResolvedValue([{ ...makeup, waivers: [] }]);

    await renderPage();

    const list = await screen.findByRole('list', { name: 'Services offerts' });
    expect(within(list).queryByText(/Décharges requises/)).not.toBeInTheDocument();
  });

  it('cancelling closes the form and forgets what was typed', async () => {
    const user = userEvent.setup();
    vi.mocked(getOwnerServices).mockResolvedValue([makeup]);
    await renderPage();

    await openForm(user);
    await user.type(screen.getByLabelText(/Nom \(français\)/), 'Brouillon');
    await user.click(screen.getByRole('button', { name: 'Annuler' }));

    expect(screen.queryByRole('form', { name: 'Nouveau service' })).not.toBeInTheDocument();
    await openForm(user);
    expect(screen.getByLabelText(/Nom \(français\)/)).toHaveValue('');
    expect(createService).not.toHaveBeenCalled();
  });

  it.each([ROLES.Client, ROLES.Artist])('denies the page to %s', async role => {
    vi.mocked(getOwnerServices).mockResolvedValue([makeup]);

    await renderPage('fr', role);

    // The test i18n instance loads the auth namespace (SLK-27), so the real
    // French message is shown.
    expect(await screen.findByRole('alert')).toHaveTextContent(
      "Vous n'avez pas la permission d'accéder à cette page."
    );
    expect(screen.queryByRole('button', { name: 'Ajouter un service' })).not.toBeInTheDocument();
  });

  it('has no WCAG 2.1 A/AA violations with the form open and showing errors', async () => {
    const user = userEvent.setup();
    vi.mocked(getOwnerServices).mockResolvedValue([{ ...makeup, waivers: [serviceWaiver] }]);
    vi.mocked(getWaivers).mockResolvedValue([lashWaiver, allergyWaiver]);
    const { container } = await renderPage();

    await openForm(user);
    await user.click(screen.getByRole('checkbox', { name: 'Ce service nécessite une décharge' }));
    await screen.findByRole('group', { name: 'Décharges à faire signer' });
    await user.click(screen.getByRole('button', { name: 'Enregistrer le service' }));
    expect(screen.getByText('Choisissez au moins une décharge.')).toBeInTheDocument();

    await expectNoAxeViolations(container);
  });
});
