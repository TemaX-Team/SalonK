import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { I18nextProvider } from 'react-i18next';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { routes } from '@/app/Router';
import { AuthContext, type AuthState } from '@/auth/AuthContext';
import { ROLES } from '@/auth/roles';
import {
  deactivateService,
  getActiveAppointments,
  getOwnerServices,
  reactivateService,
  RESOURCE_TYPES,
  updateService,
  type SalonService,
  type ServiceAppointment,
} from '@/pages/appointment-booking/service/servicesApi';
import { getWaivers, type Waiver } from '@/pages/client-management/waiver/waiversApi';
import { expectNoAxeViolations } from '@/test/axe';
import { createTestI18n } from '@/test/i18nTestInstance';

// OWN-SLK-75: the Owner edits a service in a window, deactivates it after seeing
// the appointments that use it (they are kept), and reactivates it (FR/EN).

vi.mock('@/pages/appointment-booking/service/servicesApi', async importOriginal => {
  const actual =
    await importOriginal<typeof import('@/pages/appointment-booking/service/servicesApi')>();
  return {
    ...actual,
    getOwnerServices: vi.fn(),
    updateService: vi.fn(),
    deactivateService: vi.fn(),
    reactivateService: vi.fn(),
    getActiveAppointments: vi.fn(),
  };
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
  titleFr: 'Allergies et consentement',
  titleEn: 'Allergies and consent',
};

const makeup: SalonService = {
  serviceId: 1,
  nameFr: 'Maquillage complet',
  nameEn: 'Full makeup',
  descriptionFr: 'Maquillage pour toute occasion',
  descriptionEn: 'Makeup for any occasion',
  duration: 60,
  price: 45,
  resourcesNeeded: [RESOURCE_TYPES.Chair],
  waivers: [],
  active: true,
};

const lashes: SalonService = {
  serviceId: 2,
  nameFr: 'Pose de cils',
  nameEn: 'Lash extensions',
  descriptionFr: null,
  descriptionEn: 'Classic extensions',
  duration: 90,
  price: 120.5,
  resourcesNeeded: [RESOURCE_TYPES.Bed],
  waivers: [],
  active: true,
};

const appointment: ServiceAppointment = {
  appointmentId: 31,
  startTime: '2026-12-21T15:00:00+00:00',
  endTime: '2026-12-21T16:30:00+00:00',
  clientName: 'Maria Garcia',
  services: [
    { serviceId: 2, nameFr: 'Pose de cils', nameEn: 'Lash extensions' },
    { serviceId: 7, nameFr: 'Sourcils', nameEn: 'Brows' },
  ],
};

const owner: AuthState = {
  isLoading: false,
  isAuthenticated: true,
  role: ROLES.Owner,
  getAccessToken: () => Promise.resolve('token'),
};

async function renderPage(language = 'fr') {
  const i18n = await createTestI18n(language);
  const router = createMemoryRouter(routes, { initialEntries: ['/owner/services'] });

  return render(
    <I18nextProvider i18n={i18n}>
      <AuthContext.Provider value={owner}>
        <RouterProvider router={router} />
      </AuthContext.Provider>
    </I18nextProvider>
  );
}

async function card(name: string) {
  const list = await screen.findByRole('list', { name: /Services offerts|Current services/ });
  return within(list)
    .getAllByRole('listitem')
    .find(item => within(item).queryByRole('heading', { name }))!;
}

async function openEdit(user: ReturnType<typeof userEvent.setup>, name: string, buttonName = 'Modifier') {
  await user.click(within(await card(name)).getByRole('button', { name: buttonName }));
  return screen.getByRole('dialog');
}

async function openDeactivate(user: ReturnType<typeof userEvent.setup>, name: string, buttonName = 'Désactiver') {
  await user.click(within(await card(name)).getByRole('button', { name: buttonName }));
  return screen.getByRole('dialog');
}

describe('OwnerServices: edit a service', () => {
  beforeEach(() => {
    vi.mocked(getOwnerServices).mockReset().mockResolvedValue([makeup, lashes]);
    vi.mocked(updateService).mockReset();
    vi.mocked(deactivateService).mockReset();
    vi.mocked(reactivateService).mockReset();
    vi.mocked(getActiveAppointments).mockReset();
    vi.mocked(getWaivers).mockReset().mockResolvedValue([lashWaiver, allergyWaiver]);
  });

  it('opens a window filled with the service, focused on its first field', async () => {
    const user = userEvent.setup();
    await renderPage();

    const dialog = await openEdit(user, 'Pose de cils');

    expect(dialog).toHaveAccessibleName('Modifier « Pose de cils »');
    expect(dialog).toHaveAttribute('aria-modal', 'true');
    const nameFr = within(dialog).getByLabelText(/Nom \(français\)/);
    expect(nameFr).toHaveValue('Pose de cils');
    expect(nameFr).toHaveFocus();
    expect(within(dialog).getByLabelText(/Nom \(anglais\)/)).toHaveValue('Lash extensions');
    expect(within(dialog).getByLabelText('Description (français)')).toHaveValue('');
    expect(within(dialog).getByLabelText('Description (anglais)')).toHaveValue('Classic extensions');
    expect(within(dialog).getByLabelText(/Durée \(minutes\)/)).toHaveValue(90);
    expect(within(dialog).getByLabelText(/Prix \(\$\)/)).toHaveValue('120,50');
    expect(within(dialog).getByRole('checkbox', { name: 'Lit' })).toBeChecked();
    expect(within(dialog).getByRole('checkbox', { name: 'Chaise' })).not.toBeChecked();
    expect(within(dialog).getByRole('checkbox', { name: 'Ce service nécessite une décharge' })).not.toBeChecked();
  });

  it('saves the new information and shows it on the service', async () => {
    const user = userEvent.setup();
    vi.mocked(updateService).mockResolvedValue({
      ...lashes,
      nameFr: 'Pose de cils volume',
      price: 150,
    });
    await renderPage();

    const dialog = await openEdit(user, 'Pose de cils');
    const nameFr = within(dialog).getByLabelText(/Nom \(français\)/);
    await user.clear(nameFr);
    await user.type(nameFr, 'Pose de cils volume');
    const price = within(dialog).getByLabelText(/Prix \(\$\)/);
    await user.clear(price);
    await user.type(price, '150');
    await user.click(within(dialog).getByRole('button', { name: 'Enregistrer les modifications' }));

    expect(updateService).toHaveBeenCalledWith(2, {
      nameFr: 'Pose de cils volume',
      nameEn: 'Lash extensions',
      descriptionFr: null,
      descriptionEn: 'Classic extensions',
      duration: 90,
      price: 150,
      resourcesNeeded: [RESOURCE_TYPES.Bed],
      waiverIds: [],
    });
    expect(await screen.findByRole('status')).toHaveTextContent(
      'Le service « Pose de cils volume » a été modifié.'
    );
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    const edited = await card('Pose de cils volume');
    expect(within(edited).getByText(/150,00\s\$/)).toBeInTheDocument();
    expect(within(edited).getByRole('button', { name: 'Modifier' })).toHaveFocus();
  });

  it('checks the form like Add service and saves nothing while it is invalid', async () => {
    const user = userEvent.setup();
    await renderPage();

    const dialog = await openEdit(user, 'Pose de cils');
    await user.clear(within(dialog).getByLabelText(/Nom \(anglais\)/));
    await user.click(within(dialog).getByRole('button', { name: 'Enregistrer les modifications' }));

    const nameEn = within(dialog).getByLabelText(/Nom \(anglais\)/);
    expect(nameEn).toHaveAttribute('aria-invalid', 'true');
    expect(nameEn).toHaveAccessibleDescription('Ce champ est obligatoire.');
    expect(nameEn).toHaveFocus();
    expect(updateService).not.toHaveBeenCalled();
  });

  it('keeps the window open with what was typed when saving fails', async () => {
    const user = userEvent.setup();
    vi.mocked(updateService).mockRejectedValue(new Error('HTTP 500'));
    await renderPage();

    const dialog = await openEdit(user, 'Pose de cils');
    await user.type(within(dialog).getByLabelText('Description (français)'), 'Classique');
    await user.click(within(dialog).getByRole('button', { name: 'Enregistrer les modifications' }));

    expect(await within(dialog).findByRole('alert')).toHaveTextContent(
      'Impossible de modifier le service. Veuillez réessayer.'
    );
    expect(within(dialog).getByLabelText('Description (français)')).toHaveValue('Classique');
    expect(within(await card('Pose de cils')).queryByText('Classique')).not.toBeInTheDocument();
  });

  it('disables saving while the change is being saved', async () => {
    const user = userEvent.setup();
    vi.mocked(updateService).mockReturnValue(new Promise(() => {}));
    await renderPage();

    const dialog = await openEdit(user, 'Pose de cils');
    await user.click(within(dialog).getByRole('button', { name: 'Enregistrer les modifications' }));

    expect(within(dialog).getByRole('button', { name: 'Enregistrement…' })).toBeDisabled();
    expect(within(dialog).getByRole('button', { name: 'Annuler' })).toBeDisabled();
  });

  it('closes with Annuler or Escape without saving, and returns focus to Modifier', async () => {
    const user = userEvent.setup();
    await renderPage();

    let dialog = await openEdit(user, 'Pose de cils');
    await user.type(within(dialog).getByLabelText(/Nom \(français\)/), ' modifié');
    await user.click(within(dialog).getByRole('button', { name: 'Annuler' }));

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(within(await card('Pose de cils')).getByRole('button', { name: 'Modifier' })).toHaveFocus();

    dialog = await openEdit(user, 'Pose de cils');
    expect(within(dialog).getByLabelText(/Nom \(français\)/)).toHaveValue('Pose de cils');
    await user.keyboard('{Escape}');

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(within(await card('Pose de cils')).getByRole('button', { name: 'Modifier' })).toHaveFocus();
    expect(updateService).not.toHaveBeenCalled();
  });

  it('keeps Tab inside the window', async () => {
    const user = userEvent.setup();
    await renderPage();

    const dialog = await openEdit(user, 'Pose de cils');
    within(dialog).getByRole('button', { name: 'Annuler' }).focus();
    await user.tab();

    expect(dialog).toContainElement(document.activeElement as HTMLElement);
    await user.tab({ shift: true });
    expect(within(dialog).getByRole('button', { name: 'Annuler' })).toHaveFocus();
  });

  it('shows the waivers the service requires, keeping one retired since', async () => {
    const user = userEvent.setup();
    const withWaivers: SalonService = {
      ...lashes,
      waivers: [
        { waiverId: 3, titleFr: 'Extensions de cils', titleEn: 'Eyelash extensions' },
        { waiverId: 9, titleFr: 'Ancienne décharge', titleEn: 'Old waiver' },
      ],
    };
    vi.mocked(getOwnerServices).mockResolvedValue([withWaivers]);
    vi.mocked(updateService).mockResolvedValue(withWaivers);
    await renderPage();

    const dialog = await openEdit(user, 'Pose de cils');

    expect(within(dialog).getByRole('checkbox', { name: 'Ce service nécessite une décharge' })).toBeChecked();
    expect(await within(dialog).findByRole('checkbox', { name: 'Extensions de cils' })).toBeChecked();
    expect(within(dialog).getByRole('checkbox', { name: 'Allergies et consentement' })).not.toBeChecked();
    const retired = within(dialog).getByRole('checkbox', { name: 'Ancienne décharge (retirée)' });
    expect(retired).toBeChecked();

    await user.click(retired);
    await user.click(within(dialog).getByRole('checkbox', { name: 'Allergies et consentement' }));
    await user.click(within(dialog).getByRole('button', { name: 'Enregistrer les modifications' }));

    expect(updateService).toHaveBeenCalledWith(2, expect.objectContaining({ waiverIds: [3, 5] }));
  });

  it('can stop requiring waivers', async () => {
    const user = userEvent.setup();
    const withWaiver: SalonService = {
      ...lashes,
      waivers: [{ waiverId: 3, titleFr: 'Extensions de cils', titleEn: 'Eyelash extensions' }],
    };
    vi.mocked(getOwnerServices).mockResolvedValue([withWaiver]);
    vi.mocked(updateService).mockResolvedValue(lashes);
    await renderPage();

    const dialog = await openEdit(user, 'Pose de cils');
    await user.click(within(dialog).getByRole('checkbox', { name: 'Ce service nécessite une décharge' }));
    await user.click(within(dialog).getByRole('button', { name: 'Enregistrer les modifications' }));

    expect(updateService).toHaveBeenCalledWith(2, expect.objectContaining({ waiverIds: [] }));
  });

  it('is translated in English', async () => {
    const user = userEvent.setup();
    vi.mocked(updateService).mockResolvedValue({ ...lashes, nameEn: 'Volume lashes' });
    await renderPage('en');

    const dialog = await openEdit(user, 'Lash extensions', 'Edit');

    expect(dialog).toHaveAccessibleName('Edit “Lash extensions”');
    expect(within(dialog).getByLabelText(/Price \(\$\)/)).toHaveValue('120.50');
    expect(within(dialog).getByRole('checkbox', { name: 'Bed' })).toBeChecked();
    await user.click(within(dialog).getByRole('button', { name: 'Save changes' }));

    expect(await screen.findByRole('status')).toHaveTextContent('“Volume lashes” was updated.');
  });

  it('has no WCAG 2.1 A/AA violations with the edit window open', async () => {
    const user = userEvent.setup();
    const { container } = await renderPage();

    await openEdit(user, 'Pose de cils');

    await expectNoAxeViolations(container.ownerDocument.body);
  });
});

describe('OwnerServices: deactivate and reactivate a service', () => {
  beforeEach(() => {
    vi.mocked(getOwnerServices).mockReset().mockResolvedValue([makeup, lashes]);
    vi.mocked(updateService).mockReset();
    vi.mocked(deactivateService).mockReset();
    vi.mocked(reactivateService).mockReset();
    vi.mocked(getActiveAppointments).mockReset();
    vi.mocked(getWaivers).mockReset().mockResolvedValue([]);
  });

  it('lists the appointments that use the service, then deactivates it and keeps them', async () => {
    const user = userEvent.setup();
    vi.mocked(getActiveAppointments).mockResolvedValue([appointment]);
    vi.mocked(deactivateService).mockResolvedValue();
    await renderPage();

    const dialog = await openDeactivate(user, 'Pose de cils');

    expect(dialog).toHaveAccessibleName('Désactiver « Pose de cils » ?');
    expect(getActiveAppointments).toHaveBeenCalledWith(2);
    expect(await within(dialog).findByText(
      '1 rendez-vous à venir utilise ce service. Il ne sera pas annulé :'
    )).toBeInTheDocument();
    const item = within(within(dialog).getByRole('list')).getByRole('listitem');
    expect(within(item).getByRole('link', { name: /21 décembre 2026/ })).toHaveAttribute(
      'href',
      '/owner/schedule/appointments/31'
    );
    expect(item).toHaveTextContent('Maria Garcia');
    expect(item).toHaveTextContent('Pose de cils, Sourcils');

    await user.click(within(dialog).getByRole('button', { name: 'Désactiver le service' }));

    expect(deactivateService).toHaveBeenCalledWith(2);
    expect(await screen.findByRole('status')).toHaveTextContent(
      "Le service « Pose de cils » a été désactivé. 1 rendez-vous à venir l'utilise encore."
    );
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    const deactivated = await card('Pose de cils');
    expect(within(deactivated).getByText('Désactivé')).toBeInTheDocument();
    expect(within(deactivated).queryByRole('button', { name: 'Désactiver' })).not.toBeInTheDocument();
    expect(within(deactivated).getByRole('button', { name: 'Réactiver' })).toHaveFocus();
  });

  it('says when no appointment uses the service', async () => {
    const user = userEvent.setup();
    let found: (appointments: ServiceAppointment[]) => void = () => {};
    vi.mocked(getActiveAppointments).mockReturnValue(
      new Promise<ServiceAppointment[]>(resolve => {
        found = resolve;
      })
    );
    vi.mocked(deactivateService).mockResolvedValue();
    await renderPage();

    const dialog = await openDeactivate(user, 'Maquillage complet');

    expect(within(dialog).getByText('Recherche des rendez-vous qui utilisent ce service…')).toBeInTheDocument();
    found([]);
    expect(await within(dialog).findByText("Aucun rendez-vous à venir n'utilise ce service.")).toBeInTheDocument();
    expect(within(dialog).getByText(
      "Les clients ne pourront plus voir ni réserver ce service. Il n'est pas supprimé : vous pourrez le réactiver."
    )).toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: 'Désactiver le service' }));

    expect(await screen.findByRole('status')).toHaveTextContent(
      'Le service « Maquillage complet » a été désactivé.'
    );
  });

  it('does not deactivate while the appointments are loading or cannot be checked', async () => {
    const user = userEvent.setup();
    vi.mocked(getActiveAppointments).mockRejectedValue(new Error('HTTP 500'));
    await renderPage();

    const dialog = await openDeactivate(user, 'Pose de cils');

    expect(within(dialog).queryByRole('button', { name: 'Désactiver le service' })).not.toBeInTheDocument();
    expect(await within(dialog).findByRole('alert')).toHaveTextContent(
      'Impossible de vérifier les rendez-vous de ce service. Veuillez réessayer plus tard.'
    );
    expect(within(dialog).queryByRole('button', { name: 'Désactiver le service' })).not.toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: 'Annuler' }));

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(deactivateService).not.toHaveBeenCalled();
    expect(within(await card('Pose de cils')).getByRole('button', { name: 'Désactiver' })).toHaveFocus();
  });

  it('changes nothing when the owner cancels', async () => {
    const user = userEvent.setup();
    vi.mocked(getActiveAppointments).mockResolvedValue([appointment]);
    await renderPage();

    const dialog = await openDeactivate(user, 'Pose de cils');
    await within(dialog).findByRole('link');
    await user.keyboard('{Escape}');

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(deactivateService).not.toHaveBeenCalled();
    expect(within(await card('Pose de cils')).queryByText('Désactivé')).not.toBeInTheDocument();
  });

  it('keeps the window open with an error when deactivating fails', async () => {
    const user = userEvent.setup();
    vi.mocked(getActiveAppointments).mockResolvedValue([]);
    vi.mocked(deactivateService).mockRejectedValue(new Error('HTTP 500'));
    await renderPage();

    const dialog = await openDeactivate(user, 'Pose de cils');
    await user.click(await within(dialog).findByRole('button', { name: 'Désactiver le service' }));

    expect(await within(dialog).findByRole('alert')).toHaveTextContent(
      'Impossible de désactiver le service. Veuillez réessayer.'
    );
    expect(within(await card('Pose de cils')).queryByText('Désactivé')).not.toBeInTheDocument();
  });

  it('disables the buttons while deactivating', async () => {
    const user = userEvent.setup();
    vi.mocked(getActiveAppointments).mockResolvedValue([]);
    vi.mocked(deactivateService).mockReturnValue(new Promise(() => {}));
    await renderPage();

    const dialog = await openDeactivate(user, 'Pose de cils');
    await user.click(await within(dialog).findByRole('button', { name: 'Désactiver le service' }));

    expect(within(dialog).getByRole('button', { name: 'Désactivation…' })).toBeDisabled();
    expect(within(dialog).getByRole('button', { name: 'Annuler' })).toBeDisabled();
  });

  it('shows deactivated services to the owner, and reactivates one', async () => {
    const user = userEvent.setup();
    vi.mocked(getOwnerServices).mockResolvedValue([makeup, { ...lashes, active: false }]);
    vi.mocked(reactivateService).mockResolvedValue();
    await renderPage();

    const retired = await card('Pose de cils');
    expect(within(retired).getByText('Désactivé')).toBeInTheDocument();
    expect(within(await card('Maquillage complet')).queryByText('Désactivé')).not.toBeInTheDocument();
    await user.click(within(retired).getByRole('button', { name: 'Réactiver' }));

    expect(reactivateService).toHaveBeenCalledWith(2);
    expect(await screen.findByRole('status')).toHaveTextContent('Le service « Pose de cils » a été réactivé.');
    const reactivated = await card('Pose de cils');
    expect(within(reactivated).queryByText('Désactivé')).not.toBeInTheDocument();
    expect(within(reactivated).getByRole('button', { name: 'Désactiver' })).toHaveFocus();
  });

  it('says so when reactivating fails', async () => {
    const user = userEvent.setup();
    vi.mocked(getOwnerServices).mockResolvedValue([{ ...lashes, active: false }]);
    vi.mocked(reactivateService).mockRejectedValue(new Error('HTTP 500'));
    await renderPage();

    await user.click(within(await card('Pose de cils')).getByRole('button', { name: 'Réactiver' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Impossible de réactiver le service « Pose de cils ». Veuillez réessayer.'
    );
    expect(within(await card('Pose de cils')).getByText('Désactivé')).toBeInTheDocument();
  });

  it('is translated in English', async () => {
    const user = userEvent.setup();
    vi.mocked(getActiveAppointments).mockResolvedValue([appointment, { ...appointment, appointmentId: 32 }]);
    vi.mocked(deactivateService).mockResolvedValue();
    vi.mocked(reactivateService).mockResolvedValue();
    await renderPage('en');

    const dialog = await openDeactivate(user, 'Lash extensions', 'Deactivate');

    expect(dialog).toHaveAccessibleName('Deactivate “Lash extensions”?');
    expect(await within(dialog).findByText(
      '2 upcoming appointments use this service. They will not be cancelled:'
    )).toBeInTheDocument();
    expect(within(dialog).getAllByRole('listitem')[0]).toHaveTextContent('Lash extensions, Brows');
    await user.click(within(dialog).getByRole('button', { name: 'Deactivate service' }));

    expect(await screen.findByRole('status')).toHaveTextContent(
      '“Lash extensions” was deactivated. 2 upcoming appointments still use it.'
    );
    const deactivated = await card('Lash extensions');
    expect(within(deactivated).getByText('Deactivated')).toBeInTheDocument();
    await user.click(within(deactivated).getByRole('button', { name: 'Reactivate' }));
    expect(await screen.findByRole('status')).toHaveTextContent('“Lash extensions” was reactivated.');
  });

  it('has no WCAG 2.1 A/AA violations with the deactivate window open', async () => {
    const user = userEvent.setup();
    vi.mocked(getOwnerServices).mockResolvedValue([makeup, { ...lashes, active: false }]);
    vi.mocked(getActiveAppointments).mockResolvedValue([appointment]);
    const { container } = await renderPage();

    const dialog = await openDeactivate(user, 'Maquillage complet');
    await within(dialog).findByRole('link');

    await expectNoAxeViolations(container.ownerDocument.body);
  });
});
