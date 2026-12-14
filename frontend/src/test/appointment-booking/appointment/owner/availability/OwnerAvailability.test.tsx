import { fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { I18nextProvider } from 'react-i18next';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { routes } from '@/app/Router';
import { AuthContext, type AuthState } from '@/auth/AuthContext';
import { ROLES, type Role } from '@/auth/roles';
import {
  blockPeriod,
  getBlockedPeriods,
  removeBlockedPeriod,
  type BlockedPeriod,
  type OverlappingAppointment,
} from '@/pages/appointment-booking/appointment/owner/availability/availabilityApi';
import { expectNoAxeViolations } from '@/test/axe';
import { createTestI18n } from '@/test/i18nTestInstance';

// SLK-34 Manage appointment availability: the owner blocks and unblocks dates (FR/EN).

vi.mock(
  '@/pages/appointment-booking/appointment/owner/availability/availabilityApi',
  async importOriginal => {
    const actual =
      await importOriginal<
        typeof import('@/pages/appointment-booking/appointment/owner/availability/availabilityApi')
      >();
    return {
      ...actual,
      getBlockedPeriods: vi.fn(),
      blockPeriod: vi.fn(),
      removeBlockedPeriod: vi.fn(),
    };
  }
);

const vacation: BlockedPeriod = {
  blockedPeriodId: 3,
  startDate: '2031-03-04',
  endDate: '2031-03-06',
  reason: 'Vacances',
};

const dayOff: BlockedPeriod = {
  blockedPeriodId: 4,
  startDate: '2031-03-11',
  endDate: '2031-03-11',
  reason: null,
};

const mariaAppointment: OverlappingAppointment = {
  appointmentId: '12',
  clientName: 'Maria Lopez',
  serviceNamesFr: ['Maquillage'],
  serviceNamesEn: ['Makeup'],
  startTime: '2031-03-05T15:00:00Z',
  endTime: '2031-03-05T16:00:00Z',
  status: 'Booked',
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
  const router = createMemoryRouter(routes, { initialEntries: ['/owner/availability'] });

  return render(
    <I18nextProvider i18n={i18n}>
      <AuthContext.Provider value={signedInAs(role)}>
        <RouterProvider router={router} />
      </AuthContext.Provider>
    </I18nextProvider>
  );
}

function setDate(label: RegExp, value: string) {
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
}

function blockButton() {
  return screen.getByRole('button', { name: 'Bloquer ces dates' });
}

describe('OwnerAvailability', () => {
  beforeEach(() => {
    vi.mocked(getBlockedPeriods).mockReset();
    vi.mocked(blockPeriod).mockReset();
    vi.mocked(removeBlockedPeriod).mockReset();
  });

  it('shows the upcoming blocked dates in French and marks Disponibilités in the sidebar', async () => {
    vi.mocked(getBlockedPeriods).mockResolvedValue([dayOff, vacation]);

    await renderPage();

    expect(await screen.findByRole('heading', { level: 1, name: 'Disponibilités' })).toBeInTheDocument();
    const list = await screen.findByRole('list', { name: 'Dates bloquées' });
    const items = within(list).getAllByRole('listitem');
    // Earliest first, whatever order the API used.
    expect(items[0]).toHaveTextContent('du mardi 4 mars 2031 au jeudi 6 mars 2031');
    expect(items[0]).toHaveTextContent('Vacances');
    expect(items[1]).toHaveTextContent('mardi 11 mars 2031');

    const sidebar = screen.getByRole('navigation', { name: 'Outils du propriétaire' });
    expect(within(sidebar).getByRole('link', { name: 'Disponibilités' })).toHaveAttribute(
      'aria-current',
      'page'
    );
    expect(screen.getByRole('link', { name: "Voir l'horaire" })).toHaveAttribute('href', '/owner/schedule');
  });

  it('shows the page in English', async () => {
    vi.mocked(getBlockedPeriods).mockResolvedValue([vacation]);

    await renderPage('en');

    expect(await screen.findByRole('heading', { level: 1, name: 'Availability' })).toBeInTheDocument();
    const list = await screen.findByRole('list', { name: 'Blocked dates' });
    expect(within(list).getByText('Tuesday, March 4, 2031 to Thursday, March 6, 2031')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Block these dates' })).toBeInTheDocument();
    expect(screen.getByLabelText('End date')).toHaveAccessibleDescription('Leave empty to block a single day.');
  });

  it('says so when no dates are blocked', async () => {
    vi.mocked(getBlockedPeriods).mockResolvedValue([]);

    await renderPage();

    expect(await screen.findByText('Aucune date bloquée à venir.')).toBeInTheDocument();
  });

  it('shows an error when the blocked dates cannot be loaded', async () => {
    vi.mocked(getBlockedPeriods).mockRejectedValue(new Error('HTTP 500'));

    await renderPage();

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Impossible de charger les dates bloquées. Veuillez réessayer plus tard.'
    );
  });

  // AC1: the owner blocks a future date range.
  it('blocks a date range and adds it to the list', async () => {
    const user = userEvent.setup();
    vi.mocked(getBlockedPeriods).mockResolvedValue([dayOff]);
    vi.mocked(blockPeriod).mockResolvedValue({
      kind: 'created',
      period: { ...vacation, overlappingAppointments: [] },
    });
    await renderPage();
    await screen.findByRole('list', { name: 'Dates bloquées' });

    setDate(/^Date de début/, '2031-03-04');
    setDate(/^Date de fin/, '2031-03-06');
    await user.type(screen.getByLabelText('Raison (facultatif)'), 'Vacances');
    await user.click(blockButton());

    expect(blockPeriod).toHaveBeenCalledWith({
      startDate: '2031-03-04',
      endDate: '2031-03-06',
      reason: 'Vacances',
      confirmOverlap: false,
    });
    expect(await screen.findByRole('status')).toHaveTextContent(
      'Dates bloquées : du mardi 4 mars 2031 au jeudi 6 mars 2031.'
    );
    const items = within(screen.getByRole('list', { name: 'Dates bloquées' })).getAllByRole('listitem');
    expect(items).toHaveLength(2);
    expect(items[0]).toHaveTextContent('Vacances');
    expect(screen.getByLabelText(/^Date de début/)).toHaveValue('');
  });

  // AC1: a single date (no end date) is sent as one day.
  it('blocks a single date when the end date is left empty', async () => {
    const user = userEvent.setup();
    vi.mocked(getBlockedPeriods).mockResolvedValue([]);
    vi.mocked(blockPeriod).mockResolvedValue({
      kind: 'created',
      period: { ...dayOff, overlappingAppointments: [] },
    });
    await renderPage();
    await screen.findByText('Aucune date bloquée à venir.');

    setDate(/^Date de début/, '2031-03-11');
    await user.click(blockButton());

    expect(blockPeriod).toHaveBeenCalledWith({
      startDate: '2031-03-11',
      endDate: null,
      reason: null,
      confirmOverlap: false,
    });
    expect(await screen.findByRole('status')).toHaveTextContent('Dates bloquées : mardi 11 mars 2031.');
    expect(screen.queryByText('Aucune date bloquée à venir.')).not.toBeInTheDocument();
  });

  // AC6: invalid dates are explained and nothing is sent.
  it('explains invalid dates and sends nothing', async () => {
    const user = userEvent.setup();
    vi.mocked(getBlockedPeriods).mockResolvedValue([]);
    await renderPage();
    await screen.findByText('Aucune date bloquée à venir.');

    await user.click(blockButton());
    const start = screen.getByLabelText(/^Date de début/);
    expect(start).toHaveAccessibleDescription('Choisissez une date de début.');
    expect(start).toHaveFocus();

    setDate(/^Date de début/, '2020-01-10');
    await user.click(blockButton());
    expect(start).toHaveAccessibleDescription('Choisissez une date à partir de demain.');

    setDate(/^Date de début/, '2031-03-10');
    setDate(/^Date de fin/, '2031-03-08');
    await user.click(blockButton());
    expect(screen.getByLabelText(/^Date de fin/)).toHaveAccessibleDescription(
      'Laissez vide pour bloquer une seule journée. La date de fin ne peut pas être avant la date de début.'
    );

    expect(blockPeriod).not.toHaveBeenCalled();
  });

  it('only offers dates from tomorrow on in the date pickers', async () => {
    vi.mocked(getBlockedPeriods).mockResolvedValue([]);
    await renderPage();
    await screen.findByText('Aucune date bloquée à venir.');

    const min = screen.getByLabelText(/^Date de début/).getAttribute('min')!;
    expect(min > new Date(Date.now() - 86_400_000).toISOString().slice(0, 10)).toBe(true);

    setDate(/^Date de début/, '2031-03-10');
    expect(screen.getByLabelText(/^Date de fin/)).toHaveAttribute('min', '2031-03-10');
  });

  // AC4: existing appointments -> warning, nothing stored until confirmed, never cancelled.
  it('warns about appointments in the period and only blocks once the owner confirms', async () => {
    const user = userEvent.setup();
    vi.mocked(getBlockedPeriods).mockResolvedValue([]);
    vi.mocked(blockPeriod)
      .mockResolvedValueOnce({ kind: 'overlap', appointments: [mariaAppointment] })
      .mockResolvedValueOnce({
        kind: 'created',
        period: { ...vacation, overlappingAppointments: [mariaAppointment] },
      });
    await renderPage();
    await screen.findByText('Aucune date bloquée à venir.');

    setDate(/^Date de début/, '2031-03-04');
    setDate(/^Date de fin/, '2031-03-06');
    await user.click(blockButton());

    const title = await screen.findByRole('heading', { name: '1 rendez-vous tombe pendant ces dates' });
    expect(title).toHaveFocus();
    const listed = screen.getByRole('list', { name: '1 rendez-vous tombe pendant ces dates' });
    expect(listed).toHaveTextContent(/5 mars 2031, 10\sh\s00 · Maria Lopez · Maquillage/);
    expect(screen.getByText(/Ils ne seront pas annulés/)).toBeInTheDocument();
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
    expect(screen.getByText('Aucune date bloquée à venir.')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Bloquer quand même' }));

    expect(blockPeriod).toHaveBeenLastCalledWith({
      startDate: '2031-03-04',
      endDate: '2031-03-06',
      reason: null,
      confirmOverlap: true,
    });
    expect(await screen.findByRole('status')).toHaveTextContent(
      '1 rendez-vous est toujours prévu pendant ces dates : pensez à contacter le client.'
    );
    expect(screen.queryByRole('heading', { name: /rendez-vous tombe/ })).not.toBeInTheDocument();
  });

  it('can back out of the warning without blocking anything', async () => {
    const user = userEvent.setup();
    vi.mocked(getBlockedPeriods).mockResolvedValue([]);
    vi.mocked(blockPeriod).mockResolvedValue({ kind: 'overlap', appointments: [mariaAppointment] });
    await renderPage();
    await screen.findByText('Aucune date bloquée à venir.');

    setDate(/^Date de début/, '2031-03-05');
    await user.click(blockButton());
    await user.click(await screen.findByRole('button', { name: 'Ne pas bloquer' }));

    expect(blockPeriod).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('heading', { name: /rendez-vous tombe/ })).not.toBeInTheDocument();
    expect(screen.getByLabelText(/^Date de début/)).toHaveValue('2031-03-05');
    expect(blockButton()).toBeInTheDocument();
  });

  it('changing the dates after a warning asks the server again', async () => {
    vi.mocked(getBlockedPeriods).mockResolvedValue([]);
    vi.mocked(blockPeriod).mockResolvedValue({ kind: 'overlap', appointments: [mariaAppointment] });
    const user = userEvent.setup();
    await renderPage();
    await screen.findByText('Aucune date bloquée à venir.');

    setDate(/^Date de début/, '2031-03-05');
    await user.click(blockButton());
    await screen.findByRole('button', { name: 'Bloquer quand même' });

    setDate(/^Date de début/, '2031-03-12');

    expect(screen.queryByRole('button', { name: 'Bloquer quand même' })).not.toBeInTheDocument();
    expect(blockButton()).toBeInTheDocument();
  });

  // AC6: a failed save says nothing changed.
  it.each([
    ['BLOCKED_PERIOD_ALREADY_BLOCKED', 'Une partie de ces dates est déjà bloquée. Rien n\'a été modifié.'],
    ['failed', "Impossible d'enregistrer les dates. Rien n'a été modifié. Veuillez réessayer."],
  ] as const)('explains a %s error and keeps the list as it was', async (code, message) => {
    const user = userEvent.setup();
    vi.mocked(getBlockedPeriods).mockResolvedValue([vacation]);
    vi.mocked(blockPeriod).mockResolvedValue({ kind: 'error', code });
    await renderPage();
    await screen.findByRole('list', { name: 'Dates bloquées' });

    setDate(/^Date de début/, '2031-03-06');
    await user.click(blockButton());

    expect(await screen.findByRole('alert')).toHaveTextContent(message);
    expect(within(screen.getByRole('list', { name: 'Dates bloquées' })).getAllByRole('listitem')).toHaveLength(1);
  });

  // AC5: the owner removes a blocked period.
  it('removes a blocked period', async () => {
    const user = userEvent.setup();
    vi.mocked(getBlockedPeriods).mockResolvedValue([vacation, dayOff]);
    vi.mocked(removeBlockedPeriod).mockResolvedValue();
    await renderPage();
    await screen.findByRole('list', { name: 'Dates bloquées' });

    await user.click(
      screen.getByRole('button', { name: 'Retirer le blocage : du mardi 4 mars 2031 au jeudi 6 mars 2031' })
    );

    expect(removeBlockedPeriod).toHaveBeenCalledWith(3);
    expect(await screen.findByRole('status')).toHaveTextContent(
      'Le blocage a été retiré. Ces dates sont de nouveau disponibles : du mardi 4 mars 2031 au jeudi 6 mars 2031.'
    );
    const items = within(screen.getByRole('list', { name: 'Dates bloquées' })).getAllByRole('listitem');
    expect(items).toHaveLength(1);
    expect(items[0]).toHaveTextContent('mardi 11 mars 2031');
  });

  it('keeps the period when removing fails', async () => {
    const user = userEvent.setup();
    vi.mocked(getBlockedPeriods).mockResolvedValue([dayOff]);
    vi.mocked(removeBlockedPeriod).mockRejectedValue(new Error('HTTP 500'));
    await renderPage();
    await screen.findByRole('list', { name: 'Dates bloquées' });

    await user.click(screen.getByRole('button', { name: 'Retirer le blocage : mardi 11 mars 2031' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Impossible de retirer le blocage. Rien n\'a été modifié. Veuillez réessayer.'
    );
    expect(within(screen.getByRole('list', { name: 'Dates bloquées' })).getAllByRole('listitem')).toHaveLength(1);
  });

  it.each([ROLES.Client, ROLES.Artist])('is not available to a %s', async role => {
    vi.mocked(getBlockedPeriods).mockResolvedValue([]);

    await renderPage('fr', role);

    expect(screen.queryByRole('heading', { level: 1, name: 'Disponibilités' })).not.toBeInTheDocument();
    expect(getBlockedPeriods).not.toHaveBeenCalled();
  });

  it('has no accessibility violations, with the warning open', async () => {
    const user = userEvent.setup();
    vi.mocked(getBlockedPeriods).mockResolvedValue([vacation]);
    vi.mocked(blockPeriod).mockResolvedValue({ kind: 'overlap', appointments: [mariaAppointment] });
    const { container } = await renderPage();
    await screen.findByRole('list', { name: 'Dates bloquées' });

    setDate(/^Date de début/, '2031-03-12');
    await user.click(blockButton());
    await screen.findByRole('button', { name: 'Bloquer quand même' });

    await expectNoAxeViolations(container);
  });
});
