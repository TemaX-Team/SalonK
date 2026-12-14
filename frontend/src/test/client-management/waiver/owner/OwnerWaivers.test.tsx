import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { I18nextProvider } from 'react-i18next';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { routes } from '@/app/Router';
import { AuthContext, type AuthState } from '@/auth/AuthContext';
import { ROLES, type Role } from '@/auth/roles';
import {
  createWaiver,
  createWaiverVersion,
  getWaivers,
  getWaiverVersions,
  WaiverUnchangedError,
  type Waiver,
  type WaiverVersion,
} from '@/pages/client-management/waiver/waiversApi';
import { expectNoAxeViolations } from '@/test/axe';
import { createTestI18n } from '@/test/i18nTestInstance';

// The Owner's waivers: add one, edit one (which saves a new version) and read its
// history. A saved version is never changed, so what a client signed stays on record.

vi.mock('@/pages/client-management/waiver/waiversApi', async importOriginal => {
  const actual =
    await importOriginal<typeof import('@/pages/client-management/waiver/waiversApi')>();
  return {
    ...actual,
    getWaivers: vi.fn(),
    getWaiverVersions: vi.fn(),
    createWaiver: vi.fn(),
    createWaiverVersion: vi.fn(),
  };
});

const lashWaiver: Waiver = {
  waiverId: 3,
  active: true,
  versionNumber: 2,
  titleFr: 'Extensions de cils',
  titleEn: 'Eyelash extensions',
  bodyFr: 'Je comprends les risques de la colle.',
  bodyEn: 'I understand the risks of the glue.',
  createdAt: '2026-12-01T12:00:00Z',
  updatedAt: '2026-12-10T12:00:00Z',
};

const allergyWaiver: Waiver = {
  ...lashWaiver,
  waiverId: 5,
  versionNumber: 1,
  titleFr: 'Allergies et consentement',
  titleEn: 'Allergies and consent',
  bodyFr: "J'ai déclaré mes allergies.",
  bodyEn: 'I declared my allergies.',
  updatedAt: '2026-12-01T12:00:00Z',
};

const lashHistory: WaiverVersion[] = [
  {
    waiverVersionId: 32,
    waiverId: 3,
    versionNumber: 2,
    titleFr: 'Extensions de cils',
    titleEn: 'Eyelash extensions',
    bodyFr: 'Je comprends les risques de la colle.',
    bodyEn: 'I understand the risks of the glue.',
    createdAt: '2026-12-10T12:00:00Z',
  },
  {
    waiverVersionId: 31,
    waiverId: 3,
    versionNumber: 1,
    titleFr: 'Extensions de cils',
    titleEn: 'Eyelash extensions',
    bodyFr: 'Première version du texte.',
    bodyEn: 'First version of the text.',
    createdAt: '2026-12-01T12:00:00Z',
  },
];

const longDate = (iso: string, language: string) =>
  new Intl.DateTimeFormat(language, { dateStyle: 'long' }).format(new Date(iso));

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
  const router = createMemoryRouter(routes, { initialEntries: ['/owner/waivers'] });

  return render(
    <I18nextProvider i18n={i18n}>
      <AuthContext.Provider value={signedInAs(role)}>
        <RouterProvider router={router} />
      </AuthContext.Provider>
    </I18nextProvider>
  );
}

async function card(title: string) {
  const list = await screen.findByRole('list', { name: 'Décharges existantes' });
  return within(list).getByRole('heading', { name: title }).closest('li') as HTMLElement;
}

async function fillValidForm(user: ReturnType<typeof userEvent.setup>) {
  await user.type(screen.getByLabelText(/Titre \(français\)/), ' Teinture des sourcils ');
  await user.type(screen.getByLabelText(/Titre \(anglais\)/), 'Brow tint');
  await user.type(screen.getByLabelText(/Texte \(français\)/), 'Je comprends les risques.');
  await user.type(screen.getByLabelText(/Texte \(anglais\)/), 'I understand the risks.');
}

describe('OwnerWaivers', () => {
  beforeEach(() => {
    vi.mocked(getWaivers).mockReset();
    vi.mocked(getWaiverVersions).mockReset();
    vi.mocked(createWaiver).mockReset();
    vi.mocked(createWaiverVersion).mockReset();
  });

  it('lists the waivers in French with their current version, and marks Waivers in the sidebar', async () => {
    vi.mocked(getWaivers).mockResolvedValue([lashWaiver, allergyWaiver]);

    await renderPage();

    expect(await screen.findByRole('heading', { level: 1, name: 'Décharges' })).toBeInTheDocument();
    const lashes = await card('Extensions de cils');
    expect(
      within(lashes).getByText(`Version 2 · mise à jour le ${longDate(lashWaiver.updatedAt, 'fr')}`)
    ).toBeInTheDocument();
    expect(within(lashes).getByText('Je comprends les risques de la colle.')).toBeInTheDocument();
    expect(await card('Allergies et consentement')).toBeInTheDocument();

    const sidebar = screen.getByRole('navigation', { name: 'Outils du propriétaire' });
    expect(within(sidebar).getByRole('link', { name: 'Décharges' })).toHaveAttribute(
      'aria-current',
      'page'
    );
  });

  it('lists the waivers in English', async () => {
    vi.mocked(getWaivers).mockResolvedValue([lashWaiver]);

    await renderPage('en');

    const list = await screen.findByRole('list', { name: 'Current waivers' });
    expect(within(list).getByRole('heading', { name: 'Eyelash extensions' })).toBeInTheDocument();
    expect(
      within(list).getByText(`Version 2 · updated ${longDate(lashWaiver.updatedAt, 'en')}`)
    ).toBeInTheDocument();
    expect(within(list).getByText('I understand the risks of the glue.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Add a waiver' })).toBeInTheDocument();
  });

  it('shows a loading message, then says when there are no waivers yet', async () => {
    let resolve: (waivers: Waiver[]) => void = () => {};
    vi.mocked(getWaivers).mockReturnValue(new Promise(done => { resolve = done; }));

    await renderPage();

    expect(await screen.findByText('Chargement des décharges…')).toBeInTheDocument();
    resolve([]);
    expect(await screen.findByText("Aucune décharge pour l'instant.")).toBeInTheDocument();
  });

  it('shows an error when the waivers cannot be loaded', async () => {
    vi.mocked(getWaivers).mockRejectedValue(new Error('offline'));

    await renderPage();

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Impossible de charger les décharges. Veuillez réessayer plus tard.'
    );
  });

  it('adds a waiver, explains that it cannot be changed afterwards, and shows it in the list', async () => {
    const user = userEvent.setup();
    vi.mocked(getWaivers).mockResolvedValue([]);
    const created: Waiver = {
      ...lashWaiver,
      waiverId: 8,
      versionNumber: 1,
      titleFr: 'Teinture des sourcils',
      titleEn: 'Brow tint',
    };
    vi.mocked(createWaiver).mockResolvedValue(created);
    await renderPage();

    await user.click(await screen.findByRole('button', { name: 'Ajouter une décharge' }));
    const form = screen.getByRole('form', { name: 'Nouvelle décharge' });
    expect(within(form).getByText(/chaque modification crée une nouvelle version/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Ajouter une décharge' })).not.toBeInTheDocument();
    await fillValidForm(user);
    await user.click(screen.getByRole('button', { name: 'Enregistrer la décharge' }));

    expect(createWaiver).toHaveBeenCalledWith({
      titleFr: 'Teinture des sourcils',
      titleEn: 'Brow tint',
      bodyFr: 'Je comprends les risques.',
      bodyEn: 'I understand the risks.',
    });
    expect(await screen.findByRole('status')).toHaveTextContent(
      'La décharge « Teinture des sourcils » a été ajoutée.'
    );
    expect(await card('Teinture des sourcils')).toBeInTheDocument();
    expect(screen.queryByRole('form', { name: 'Nouvelle décharge' })).not.toBeInTheDocument();
  });

  it('explains what is missing and does not save an incomplete waiver', async () => {
    const user = userEvent.setup();
    vi.mocked(getWaivers).mockResolvedValue([]);
    await renderPage();

    await user.click(await screen.findByRole('button', { name: 'Ajouter une décharge' }));
    await user.type(screen.getByLabelText(/Titre \(anglais\)/), 'Brow tint');
    await user.click(screen.getByRole('button', { name: 'Enregistrer la décharge' }));

    const titleFr = screen.getByLabelText(/Titre \(français\)/);
    expect(titleFr).toHaveFocus();
    expect(titleFr).toHaveAttribute('aria-invalid', 'true');
    expect(titleFr).toHaveAccessibleDescription('Ce champ est obligatoire.');
    expect(screen.getByLabelText(/Texte \(français\)/)).toHaveAccessibleDescription('Ce champ est obligatoire.');
    expect(screen.getByLabelText(/Titre \(anglais\)/)).not.toHaveAttribute('aria-invalid');
    expect(createWaiver).not.toHaveBeenCalled();

    await user.type(titleFr, 'T');
    expect(titleFr).not.toHaveAttribute('aria-invalid');
  });

  it('shows the length limit when a title is too long', async () => {
    const user = userEvent.setup();
    vi.mocked(getWaivers).mockResolvedValue([]);
    await renderPage();

    await user.click(await screen.findByRole('button', { name: 'Ajouter une décharge' }));
    await fillValidForm(user);
    const titleEn = screen.getByLabelText(/Titre \(anglais\)/);
    await user.clear(titleEn);
    await user.click(titleEn);
    await user.paste('a'.repeat(151));
    await user.click(screen.getByRole('button', { name: 'Enregistrer la décharge' }));

    expect(titleEn).toHaveAccessibleDescription('150 caractères au maximum.');
    expect(createWaiver).not.toHaveBeenCalled();
  });

  it('keeps the form filled in and shows an error when saving fails', async () => {
    const user = userEvent.setup();
    vi.mocked(getWaivers).mockResolvedValue([]);
    vi.mocked(createWaiver).mockRejectedValue(new Error('Failed to create waiver (HTTP 500).'));
    await renderPage();

    await user.click(await screen.findByRole('button', { name: 'Ajouter une décharge' }));
    await fillValidForm(user);
    await user.click(screen.getByRole('button', { name: 'Enregistrer la décharge' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      "Impossible d'enregistrer la décharge. Veuillez réessayer."
    );
    expect(screen.getByLabelText(/Titre \(anglais\)/)).toHaveValue('Brow tint');
  });

  it('cancelling closes the form and forgets what was typed', async () => {
    const user = userEvent.setup();
    vi.mocked(getWaivers).mockResolvedValue([]);
    await renderPage();

    await user.click(await screen.findByRole('button', { name: 'Ajouter une décharge' }));
    await user.type(screen.getByLabelText(/Titre \(français\)/), 'Brouillon');
    await user.click(screen.getByRole('button', { name: 'Annuler' }));
    await user.click(screen.getByRole('button', { name: 'Ajouter une décharge' }));

    expect(screen.getByLabelText(/Titre \(français\)/)).toHaveValue('');
  });

  it('edits a waiver by saving its next version', async () => {
    const user = userEvent.setup();
    vi.mocked(getWaivers).mockResolvedValue([lashWaiver, allergyWaiver]);
    vi.mocked(createWaiverVersion).mockResolvedValue({
      ...lashWaiver,
      versionNumber: 3,
      bodyFr: 'Risque de réaction allergique à la colle.',
      updatedAt: '2026-12-14T12:00:00Z',
    });
    await renderPage();

    await user.click(within(await card('Extensions de cils')).getByRole('button', { name: 'Modifier' }));

    const form = screen.getByRole('form', { name: 'Modifier « Extensions de cils »' });
    expect(within(form).getByText(
      "Enregistrer crée la version 3. La version 2 reste dans l'historique, et les clients qui l'ont signée devront signer la nouvelle."
    )).toBeInTheDocument();
    const titleFr = screen.getByLabelText(/Titre \(français\)/);
    expect(titleFr).toHaveFocus();
    expect(titleFr).toHaveValue('Extensions de cils');
    const bodyFr = screen.getByLabelText(/Texte \(français\)/);
    await user.clear(bodyFr);
    await user.type(bodyFr, 'Risque de réaction allergique à la colle.');
    await user.click(screen.getByRole('button', { name: 'Enregistrer la version 3' }));

    expect(createWaiverVersion).toHaveBeenCalledWith(3, {
      titleFr: 'Extensions de cils',
      titleEn: 'Eyelash extensions',
      bodyFr: 'Risque de réaction allergique à la colle.',
      bodyEn: 'I understand the risks of the glue.',
    });
    expect(await screen.findByRole('status')).toHaveTextContent(
      'La version 3 de « Extensions de cils » a été enregistrée.'
    );
    const lashes = await card('Extensions de cils');
    expect(within(lashes).getByText(/^Version 3 ·/)).toBeInTheDocument();
    expect(within(lashes).getByText('Risque de réaction allergique à la colle.')).toBeInTheDocument();
    expect(screen.getByRole('list', { name: 'Décharges existantes' }).children).toHaveLength(2);
  });

  it('does not save a version when nothing was changed', async () => {
    const user = userEvent.setup();
    vi.mocked(getWaivers).mockResolvedValue([lashWaiver]);
    await renderPage();

    await user.click(within(await card('Extensions de cils')).getByRole('button', { name: 'Modifier' }));
    await user.type(screen.getByLabelText(/Texte \(anglais\)/), '  ');
    await user.click(screen.getByRole('button', { name: 'Enregistrer la version 3' }));

    expect(screen.getByRole('alert')).toHaveTextContent(
      'Aucune modification : changez le titre ou le texte pour créer une nouvelle version.'
    );
    expect(createWaiverVersion).not.toHaveBeenCalled();
  });

  it('says so when the API finds the text unchanged', async () => {
    const user = userEvent.setup();
    vi.mocked(getWaivers).mockResolvedValue([lashWaiver]);
    vi.mocked(createWaiverVersion).mockRejectedValue(new WaiverUnchangedError());
    await renderPage();

    await user.click(within(await card('Extensions de cils')).getByRole('button', { name: 'Modifier' }));
    await user.type(screen.getByLabelText(/Titre \(anglais\)/), '!');
    await user.click(screen.getByRole('button', { name: 'Enregistrer la version 3' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Aucune modification');
  });

  it('shows the whole history of a waiver, newest first', async () => {
    const user = userEvent.setup();
    vi.mocked(getWaivers).mockResolvedValue([lashWaiver]);
    vi.mocked(getWaiverVersions).mockResolvedValue(lashHistory);
    await renderPage();

    const lashes = await card('Extensions de cils');
    const toggle = within(lashes).getByRole('button', { name: 'Historique' });
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    await user.click(toggle);

    expect(toggle).toHaveAttribute('aria-expanded', 'true');
    expect(getWaiverVersions).toHaveBeenCalledWith(3);
    const history = await within(lashes).findByRole('list', { name: 'Historique des versions' });
    const versions = within(history).getAllByRole('listitem');
    expect(versions[0]).toHaveTextContent(
      `Version 2 (actuelle) · ${longDate(lashHistory[0].createdAt, 'fr')}`
    );
    expect(versions[1]).toHaveTextContent(`Version 1 · ${longDate(lashHistory[1].createdAt, 'fr')}`);
    expect(within(versions[1]).getByText('Première version du texte.')).toBeInTheDocument();

    await user.click(toggle);
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    expect(within(lashes).queryByRole('list', { name: 'Historique des versions' })).not.toBeInTheDocument();

    await user.click(toggle);
    expect(await within(lashes).findByRole('list', { name: 'Historique des versions' })).toBeInTheDocument();
    expect(getWaiverVersions).toHaveBeenCalledTimes(1);
  });

  it('shows the history in English', async () => {
    const user = userEvent.setup();
    vi.mocked(getWaivers).mockResolvedValue([lashWaiver]);
    vi.mocked(getWaiverVersions).mockResolvedValue(lashHistory);
    await renderPage('en');

    await user.click(await screen.findByRole('button', { name: 'History' }));

    const history = await screen.findByRole('list', { name: 'Version history' });
    expect(within(history).getAllByRole('listitem')[0]).toHaveTextContent('Version 2 (current)');
    expect(within(history).getByText('First version of the text.')).toBeInTheDocument();
  });

  it('shows a loading message, then an error, when the history cannot be loaded', async () => {
    const user = userEvent.setup();
    vi.mocked(getWaivers).mockResolvedValue([lashWaiver]);
    let fail: (reason: Error) => void = () => {};
    vi.mocked(getWaiverVersions).mockReturnValue(new Promise((_, reject) => { fail = reject; }));
    await renderPage();

    const lashes = await card('Extensions de cils');
    await user.click(within(lashes).getByRole('button', { name: 'Historique' }));
    expect(within(lashes).getByText("Chargement de l'historique…")).toBeInTheDocument();
    fail(new Error('offline'));

    expect(await within(lashes).findByText("Impossible de charger l'historique.")).toBeInTheDocument();
  });

  it('reloads the history after a new version is saved', async () => {
    const user = userEvent.setup();
    vi.mocked(getWaivers).mockResolvedValue([lashWaiver]);
    vi.mocked(getWaiverVersions).mockResolvedValue(lashHistory);
    vi.mocked(createWaiverVersion).mockResolvedValue({ ...lashWaiver, versionNumber: 3, bodyFr: 'Nouveau' });
    await renderPage();

    const lashes = await card('Extensions de cils');
    await user.click(within(lashes).getByRole('button', { name: 'Historique' }));
    await within(lashes).findByRole('list', { name: 'Historique des versions' });
    await user.click(within(lashes).getByRole('button', { name: 'Modifier' }));
    await user.clear(screen.getByLabelText(/Texte \(français\)/));
    await user.type(screen.getByLabelText(/Texte \(français\)/), 'Nouveau');
    await user.click(screen.getByRole('button', { name: 'Enregistrer la version 3' }));
    await screen.findByRole('status');

    const updated = await card('Extensions de cils');
    expect(within(updated).getByRole('button', { name: 'Historique' })).toHaveAttribute('aria-expanded', 'false');
    await user.click(within(updated).getByRole('button', { name: 'Historique' }));
    expect(getWaiverVersions).toHaveBeenCalledTimes(2);
  });

  it.each([ROLES.Client, ROLES.Artist])('denies the page to %s', async role => {
    vi.mocked(getWaivers).mockResolvedValue([lashWaiver]);

    await renderPage('fr', role);

    expect(await screen.findByRole('alert')).toHaveTextContent(
      "Vous n'avez pas la permission d'accéder à cette page."
    );
    expect(screen.queryByRole('button', { name: 'Ajouter une décharge' })).not.toBeInTheDocument();
  });

  it('has no WCAG 2.1 A/AA violations with the form showing errors and a history open', async () => {
    const user = userEvent.setup();
    vi.mocked(getWaivers).mockResolvedValue([lashWaiver, allergyWaiver]);
    vi.mocked(getWaiverVersions).mockResolvedValue(lashHistory);
    const { container } = await renderPage();

    const lashes = await card('Extensions de cils');
    await user.click(within(lashes).getByRole('button', { name: 'Historique' }));
    await within(lashes).findByRole('list', { name: 'Historique des versions' });
    await user.click(screen.getByRole('button', { name: 'Ajouter une décharge' }));
    await user.click(screen.getByRole('button', { name: 'Enregistrer la décharge' }));

    await expectNoAxeViolations(container);
  });
});
