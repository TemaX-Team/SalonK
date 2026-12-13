
import {
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';

import {
  render,
  screen,
  within,
} from '@testing-library/react';

import userEvent from '@testing-library/user-event';
import { I18nextProvider } from 'react-i18next';

import ReservationDetailsModal from '@/pages/artist-resource-rental/reservation/modals/ReservationDetailsModal';

import { getReservationDetails } from '@/pages/artist-resource-rental/reservation/helpers/resourceScheduleApi';

import type {
  ReservationDetails,
} from '@/pages/artist-resource-rental/reservation/helpers/resourceScheduleTypes';

import { createTestI18n } from '../../i18nTestInstance';

vi.mock(
  '@/pages/artist-resource-rental/reservation/helpers/resourceScheduleApi',
  () => ({
    getReservationDetails: vi.fn(),
  }),
);

const mockedDetails = vi.mocked(getReservationDetails);

const reservation: ReservationDetails = {
  reservationId: 10,
  resourceId: 2,
  resourceType: 'Chair',
  startTime: '2026-12-08T15:00:00Z',
  endTime: '2026-12-08T17:00:00Z',
  status: 'Active',
  note: 'Tattoo session',
  artistName: 'Test Artist',
};

async function renderModal(language = 'en') {
  const i18n = await createTestI18n(language);
  const onClose = vi.fn();

  render(
    <I18nextProvider i18n={i18n}>
      <ReservationDetailsModal
        reservationId={10}
        onClose={onClose}
      />
    </I18nextProvider>,
  );

  return { onClose, i18n };
}

describe('ReservationDetailsModal', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    mockedDetails.mockResolvedValue(reservation);
  });

  it('loads and displays reservation details', async () => {
    await renderModal();

    const dialog = screen.getByRole('dialog', {
      name: 'Reservation details',
    });

    expect(
      await within(dialog).findByText('Tattoo session'),
    ).toBeInTheDocument();

    expect(
      within(dialog).getByText('#10'),
    ).toBeInTheDocument();

    expect(
      within(dialog).getByText('Chair #2'),
    ).toBeInTheDocument();

    expect(
      within(dialog).getByText('10:00'),
    ).toBeInTheDocument();

    expect(
      within(dialog).getByText('12:00'),
    ).toBeInTheDocument();

    expect(
      within(dialog).getByText('Confirmed'),
    ).toBeInTheDocument();
    expect(
      within(dialog).getByText('Test Artist'),
    ).toBeInTheDocument();

    expect(mockedDetails).toHaveBeenCalledWith(
      10,
      expect.any(AbortSignal),
    );
  });

  it('displays French translations and closes the modal', async () => {
    const user = userEvent.setup();
    const { onClose } = await renderModal('fr');

    const dialog = screen.getByRole('dialog', {
      name: 'Détails de la réservation',
    });

    expect(
      await within(dialog).findByText('Chaise #2'),
    ).toBeInTheDocument();

    expect(
      within(dialog).getByText('Statut'),
    ).toBeInTheDocument();

    await user.click(
      within(dialog).getByText('Fermer', {
        selector: 'button',
      }),
    );

    expect(
      within(dialog).getByText('Artiste'),
    ).toBeInTheDocument();

    expect(
      within(dialog).getByText('Test Artist'),
    ).toBeInTheDocument();

    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('displays an error when reservation details cannot be loaded', async () => {
    mockedDetails.mockRejectedValueOnce(
      new Error('Reservation not found'),
    );

    await renderModal();

    expect(
      await screen.findByRole('alert'),
    ).toHaveTextContent(
      'Could not load the reservation.',
    );

    expect(
      screen.queryByText('Tattoo session'),
    ).not.toBeInTheDocument();
  });

  it('displays a fallback when no notes are provided', async () => {
    mockedDetails.mockResolvedValueOnce({
        ...reservation,
        note: null,
    });

    await renderModal();

    expect(
        await screen.findByText('No notes'),
    ).toBeInTheDocument();
    });

    it('displays a fallback when notes contain only whitespace', async () => {
    mockedDetails.mockResolvedValueOnce({
        ...reservation,
        note: '   ',
    });

    await renderModal();

    expect(
        await screen.findByText('No notes'),
    ).toBeInTheDocument();
    });
    it('displays a loading message while fetching details', async () => {
    mockedDetails.mockImplementationOnce(
        () => new Promise<ReservationDetails>(() => {}),
    );

    await renderModal();

    expect(
        screen.getByRole('status'),
    ).toHaveTextContent('Loading...');
    });
});
