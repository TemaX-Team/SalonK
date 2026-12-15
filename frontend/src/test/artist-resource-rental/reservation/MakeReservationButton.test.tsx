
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
  fireEvent,
  waitFor,
} from '@testing-library/react';

import { I18nextProvider } from 'react-i18next';
import type { i18n as I18n } from 'i18next';

import { createTestI18n } from '@/test/i18nTestInstance';
import { ApiError } from '@/shared/api/apiClient';

import MakeReservationButton from '@/pages/artist-resource-rental/reservation/components/MakeReservationButton';

import {
  getCurrentArtist,
} from '@/pages/artist-resource-rental/reservation/helpers/resourceScheduleApi';

import type {
  ReservationResponse,
} from '@/pages/artist-resource-rental/reservation/helpers/resourceScheduleTypes';

vi.mock(
  '@/pages/artist-resource-rental/reservation/helpers/resourceScheduleApi',
  () => ({
    getCurrentArtist: vi.fn(),
  }),
);

vi.mock(
  '@/pages/artist-resource-rental/reservation/modals/AddReservationModal',
  () => ({
    default: ({
      artistId,
      onClose,
      onReservationCreated,
    }: {
      artistId: number;
      onClose: () => void;
      onReservationCreated: (
        reservation: ReservationResponse,
      ) => void;
    }) => (
      <div role="dialog">
        <span>Artist ID: {artistId}</span>

        <button onClick={onClose}>
          Close test modal
        </button>

        <button
          onClick={() =>
            onReservationCreated({
              reservationId: 10,
              resourceId: 1,
              resourceType: 'Chair',
              startTime: '2027-01-15T14:00:00Z',
              endTime: '2027-01-15T15:00:00Z',
              status: 'Active',
              message: 'Reservation created',
            })
          }
        >
          Complete test reservation
        </button>
      </div>
    ),
  }),
);

const mockedArtist = vi.mocked(getCurrentArtist);

let i18n: I18n;

function renderButton() {
  return render(
    <I18nextProvider i18n={i18n}>
      <MakeReservationButton />
    </I18nextProvider>,
  );
}

function bookingButton() {
  return screen.getByRole('button', {
    name: /make a reservation/i,
  });
}

async function openModal() {
  fireEvent.click(bookingButton());

  return await screen.findByRole('dialog');
}

describe('MakeReservationButton', () => {
  beforeEach(async () => {
    vi.resetAllMocks();

    i18n = await createTestI18n('en');

    mockedArtist.mockResolvedValue({
      artistId: 2,
    });
  });

  it('renders the reservation button', () => {
    renderButton();

    expect(bookingButton()).toBeInTheDocument();
  });

  it('does not retrieve the artist until clicked', () => {
    renderButton();

    expect(mockedArtist).not.toHaveBeenCalled();
  });

  it('retrieves the authenticated artist', async () => {
    renderButton();

    await openModal();

    expect(mockedArtist).toHaveBeenCalledTimes(1);
  });

  it('opens the modal using the correct artist ID', async () => {
    renderButton();

    await openModal();

    expect(
      screen.getByText('Artist ID: 2'),
    ).toBeInTheDocument();
  });

  it('supports a different authenticated artist', async () => {
    mockedArtist.mockResolvedValue({
      artistId: 35,
    });

    renderButton();

    await openModal();

    expect(
      screen.getByText('Artist ID: 35'),
    ).toBeInTheDocument();
  });

  it('disables the button while retrieving the artist', () => {
    mockedArtist.mockImplementation(
      () => new Promise(() => {}),
    );

    renderButton();

    fireEvent.click(bookingButton());

    expect(
      screen.getByRole('button'),
    ).toBeDisabled();

    expect(mockedArtist).toHaveBeenCalledTimes(1);
  });

  it('closes the modal', async () => {
    renderButton();

    await openModal();

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Close test modal',
      }),
    );

    expect(
      screen.queryByRole('dialog'),
    ).not.toBeInTheDocument();
  });

  it('allows reopening the modal', async () => {
    renderButton();

    await openModal();

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Close test modal',
      }),
    );

    await openModal();

    expect(mockedArtist).toHaveBeenCalledTimes(2);
  });

  it.each([
    [401, 'UNAUTHENTICATED'],
    [403, 'ARTIST_NOT_AUTHORIZED'],
    [404, 'ARTIST_NOT_FOUND'],
  ])(
    'handles HTTP %i errors',
    async (status, code) => {
      mockedArtist.mockRejectedValueOnce(
        new ApiError(
          status,
          JSON.stringify({ code }),
        ),
      );

      renderButton();

      fireEvent.click(bookingButton());

      await waitFor(() => {
        expect(bookingButton()).toBeEnabled();
      });

      expect(
        screen.queryByRole('dialog'),
      ).not.toBeInTheDocument();

      expect(
        screen.getByRole('alert'),
      ).toBeInTheDocument();
    },
  );

  it('handles an unexpected network failure', async () => {
    mockedArtist.mockRejectedValueOnce(
      new Error('Network failed'),
    );

    renderButton();

    fireEvent.click(bookingButton());

    await waitFor(() => {
      expect(bookingButton()).toBeEnabled();
    });

    expect(
      screen.queryByRole('dialog'),
    ).not.toBeInTheDocument();

    expect(
      screen.getByRole('alert'),
    ).toBeInTheDocument();
  });

  it('handles malformed API error responses', async () => {
    mockedArtist.mockRejectedValueOnce(
      new ApiError(500, 'Invalid JSON'),
    );

    renderButton();

    fireEvent.click(bookingButton());

    await waitFor(() => {
      expect(bookingButton()).toBeEnabled();
    });

    expect(
      screen.getByRole('alert'),
    ).toBeInTheDocument();
  });

  it('allows retrying after an API error', async () => {
    mockedArtist
      .mockRejectedValueOnce(
        new Error('Network failed'),
      )
      .mockResolvedValueOnce({
        artistId: 2,
      });

    renderButton();

    fireEvent.click(bookingButton());

    await waitFor(() => {
      expect(bookingButton()).toBeEnabled();
    });

    await openModal();

    expect(mockedArtist).toHaveBeenCalledTimes(2);
  });

  it('dispatches a schedule refresh after reservation creation', async () => {
    const listener = vi.fn();

    window.addEventListener(
      'salonk:reservation-created',
      listener,
    );

    try {
      renderButton();

      await openModal();

      fireEvent.click(
        screen.getByRole('button', {
          name: 'Complete test reservation',
        }),
      );

      expect(listener).toHaveBeenCalledTimes(1);
    } finally {
      window.removeEventListener(
        'salonk:reservation-created',
        listener,
      );
    }
  });

  it('renders the French reservation button', async () => {
    i18n = await createTestI18n('fr');

    renderButton();

    expect(
      screen.getByRole('button', {
        name: /faire une réservation/i,
      }),
    ).toBeInTheDocument();
  });
});
