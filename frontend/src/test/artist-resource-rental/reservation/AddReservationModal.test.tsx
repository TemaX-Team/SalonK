
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';

import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';

import { I18nextProvider } from 'react-i18next';
import type { i18n as I18n } from 'i18next';

import { createTestI18n } from '@/test/i18nTestInstance';
import { ApiError } from '@/shared/api/apiClient';

import AddReservationModal from '@/pages/artist-resource-rental/reservation/modals/AddReservationModal';

import {
  getResourceSchedule,
  makeReservation,
  addReservationNote,
} from '@/pages/artist-resource-rental/reservation/helpers/resourceScheduleApi';

import type {
  ResourceSchedule,
  ReservationResponse,
} from '@/pages/artist-resource-rental/reservation/helpers/resourceScheduleTypes';

vi.mock(
  '@/pages/artist-resource-rental/reservation/helpers/resourceScheduleApi',
  () => ({
    getResourceSchedule: vi.fn(),
    makeReservation: vi.fn(),
    addReservationNote: vi.fn(),
  }),
);

const mockedSchedule = vi.mocked(getResourceSchedule);
const mockedReservation = vi.mocked(makeReservation);
const mockedNote = vi.mocked(addReservationNote);

const onClose = vi.fn();
const onReservationCreated = vi.fn();

const resources: ResourceSchedule[] = [
  {
    resourceId: 1,
    resourceType: 'Chair',
    availabilityStatus: 'Available',
    occupancies: [],
  },
  {
    resourceId: 2,
    resourceType: 'Bed',
    availabilityStatus: 'Available',
    occupancies: [],
  },
];

const reservation: ReservationResponse = {
  reservationId: 10,
  resourceId: 2,
  resourceType: 'Bed',
  startTime: '2027-01-15T14:00:00.000Z',
  endTime: '2027-01-15T15:00:00.000Z',
  status: 'Active',
  message: 'Reservation created',
};

let i18n: I18n;

function renderModal() {
  return render(
    <I18nextProvider i18n={i18n}>
      <AddReservationModal
        artistId={2}
        onClose={onClose}
        onReservationCreated={onReservationCreated}
      />
    </I18nextProvider>,
  );
}

function apiError(status: number, code: string) {
  return new ApiError(
    status,
    JSON.stringify({ code }),
  );
}

function getDay(day: number): HTMLButtonElement {
  const buttons = Array.from(
    document.querySelectorAll<HTMLButtonElement>(
      '.sk-booking-day',
    ),
  );

  const button = buttons.find(
    (element) => element.textContent?.trim() === String(day),
  );

  if (!button) {
    throw new Error(`Calendar day ${day} not found`);
  }

  return button;
}

function getTime(index = 0): HTMLButtonElement {
  const buttons = document.querySelectorAll<HTMLButtonElement>(
    '.sk-booking-time',
  );

  const button = buttons[index];

  if (!button) {
    throw new Error(`Time slot ${index} not found`);
  }

  return button;
}

function confirmButton() {
  return screen.getByRole('button', {
    name: 'Confirm reservation',
  });
}

async function waitForCalendar() {
  await waitFor(() => {
    expect(getDay(15)).toBeEnabled();
  });
}

async function selectValidReservation() {
  await waitForCalendar();

  fireEvent.click(getDay(15));

  await waitFor(() => {
    expect(getTime()).toBeEnabled();
  });

  fireEvent.click(getTime());

  expect(confirmButton()).toBeEnabled();
}

async function createReservation() {
  await selectValidReservation();

  fireEvent.click(confirmButton());

  await screen.findByText("You're booked in.");
}

describe('AddReservationModal', () => {
  beforeEach(async () => {
    vi.resetAllMocks();

    vi.setSystemTime(
      new Date('2027-01-14T12:00:00Z'),
    );

    i18n = await createTestI18n('en');

    mockedSchedule.mockResolvedValue(resources);
    mockedReservation.mockResolvedValue(reservation);
    mockedNote.mockResolvedValue({
      ...reservation,
      message: 'Note saved',
    });
  });

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  describe('initial rendering', () => {
    it('renders the reservation modal', async () => {
      renderModal();

      expect(
        screen.getByRole('dialog'),
      ).toBeInTheDocument();

      expect(
        screen.getByRole('heading', {
          name: 'Make a reservation',
        }),
      ).toBeInTheDocument();

      await waitForCalendar();

      expect(
        screen.getByRole('button', { name: 'Bed' }),
      ).toHaveAttribute('aria-pressed', 'true');

      expect(
        screen.getByRole('button', { name: 'Chair' }),
      ).toBeInTheDocument();
    });

    it('loads the correct monthly UTC range', async () => {
      renderModal();

      await waitForCalendar();

      expect(mockedSchedule).toHaveBeenCalledWith(
        '2027-01-01T05:00:00.000Z',
        '2027-02-01T05:00:00.000Z',
        expect.any(AbortSignal),
      );
    });

    it('disables confirmation before selection', async () => {
      renderModal();

      await waitForCalendar();

      expect(confirmButton()).toBeDisabled();
    });

    it('disables past dates', async () => {
      renderModal();

      await waitForCalendar();

      expect(getDay(1)).toBeDisabled();
      expect(getDay(13)).toBeDisabled();
      expect(getDay(15)).toBeEnabled();
    });

    it('displays a loading message', async () => {
      mockedSchedule.mockImplementation(
        () => new Promise(() => {}),
      );

      renderModal();

      expect(
        screen.getByText('Checking availability...'),
      ).toBeInTheDocument();

      expect(confirmButton()).toBeDisabled();
    });

    it('displays a loading error and retries', async () => {
      mockedSchedule
        .mockRejectedValueOnce(new Error('Network failed'))
        .mockResolvedValueOnce(resources);

      renderModal();

      expect(
        await screen.findByText(
          'Availability could not be loaded.',
        ),
      ).toBeInTheDocument();

      fireEvent.click(
        screen.getByRole('button', {
          name: 'Try again',
        }),
      );

      await waitForCalendar();

      expect(mockedSchedule).toHaveBeenCalledTimes(2);
    });

    it('renders French translations', async () => {
      i18n = await createTestI18n('fr');

      renderModal();

      expect(
        screen.getByRole('heading', {
          name: 'Faire une réservation',
        }),
      ).toBeInTheDocument();

      expect(
        screen.getByRole('button', {
          name: 'Chaise',
        }),
      ).toBeInTheDocument();

      await waitForCalendar();
    });
  });

  describe('calendar navigation', () => {
    it('navigates to the next month and back', async () => {
      renderModal();

      await waitForCalendar();

      fireEvent.click(
        screen.getByRole('button', {
          name: 'Next month',
        }),
      );

      await waitFor(() => {
        expect(mockedSchedule).toHaveBeenLastCalledWith(
          '2027-02-01T05:00:00.000Z',
          '2027-03-01T05:00:00.000Z',
          expect.any(AbortSignal),
        );
      });

      fireEvent.click(
        screen.getByRole('button', {
          name: 'Previous month',
        }),
      );

      await waitForCalendar();

      expect(mockedSchedule).toHaveBeenCalledTimes(3);
    });

    it('prevents navigation into previous months', async () => {
      renderModal();

      await waitForCalendar();

      expect(
        screen.getByRole('button', {
          name: 'Previous month',
        }),
      ).toBeDisabled();
    });

    it('clears the selected time after changing month', async () => {
      renderModal();

      await selectValidReservation();

      fireEvent.click(
        screen.getByRole('button', {
          name: 'Next month',
        }),
      );

      expect(confirmButton()).toBeDisabled();
    });

    it('disables dates with no available resources', async () => {
      mockedSchedule.mockResolvedValue([]);

      renderModal();

      await waitFor(() => {
        expect(
          screen.getByText('Available', { exact: true }),
        ).toBeInTheDocument();
      });

      expect(getDay(15)).toBeDisabled();
      expect(confirmButton()).toBeDisabled();
    });
  });

  describe('availability selection', () => {
    it('recalculates availability when resource changes', async () => {
      mockedSchedule.mockResolvedValue([
        resources[0],
        {
          ...resources[1],
          availabilityStatus: 'Unavailable',
        },
      ]);

      renderModal();

      await waitFor(() => {
        expect(
          screen.getByText('Available', { exact: true }),
        ).toBeInTheDocument();
      });

      expect(getDay(15)).toBeDisabled();

      fireEvent.click(
        screen.getByRole('button', {
          name: 'Chair',
        }),
      );

      await waitForCalendar();

      expect(getDay(15)).toBeEnabled();
    });

    it('clears the selected time when resource changes', async () => {
      renderModal();

      await selectValidReservation();

      fireEvent.click(
        screen.getByRole('button', {
          name: 'Chair',
        }),
      );

      expect(confirmButton()).toBeDisabled();
    });

    it('clears the selected time when duration changes', async () => {
      renderModal();

      await selectValidReservation();

      fireEvent.change(
        screen.getByRole('combobox'),
        {
          target: { value: '120' },
        },
      );

      expect(confirmButton()).toBeDisabled();
    });

    it('generates durations in 15-minute increments', async () => {
      renderModal();

      const select = screen.getByRole('combobox');

      const options = within(select).getAllByRole('option');

      expect(options).toHaveLength(32);

      expect(
        options.map(
          (option) =>
            Number((option as HTMLOptionElement).value),
        ),
      ).toEqual(
        Array.from(
          { length: 32 },
          (_, index) => (index + 1) * 15,
        ),
      );

      await waitForCalendar();
    });

    it('disables overlapping time slots', async () => {
      mockedSchedule.mockResolvedValue([
        resources[0],
        {
          ...resources[1],
          occupancies: [
            {
              referenceId: 99,
              source: 'Appointment',
              startTime: '2027-01-15T15:00:00Z',
              endTime: '2027-01-15T16:00:00Z',
            },
          ],
        },
      ]);

      renderModal();

      await waitForCalendar();

      fireEvent.click(getDay(15));

      expect(getTime(0)).toBeEnabled();
      expect(getTime(1)).toBeDisabled();
      expect(getTime(4)).toBeDisabled();
      expect(getTime(8)).toBeEnabled();
    });

    it('disables late times for longer reservations', async () => {
      renderModal();

      await waitForCalendar();

      fireEvent.change(
        screen.getByRole('combobox'),
        {
          target: { value: '120' },
        },
      );

      fireEvent.click(getDay(15));

      expect(getTime(24)).toBeEnabled();
      expect(getTime(25)).toBeDisabled();
    });

    it('displays availability before confirmation', async () => {
      renderModal();

      await selectValidReservation();

      expect(
        screen.getByText(
          /Available for your entire reservation/,
        ),
      ).toBeInTheDocument();
    });
  });

  describe('reservation submission', () => {
    it('submits the correct UTC reservation payload', async () => {
      renderModal();

      await createReservation();

      expect(mockedReservation).toHaveBeenCalledWith(
        2,
        {
          resourceType: 'Bed',
          startTime: '2027-01-15T14:00:00.000Z',
          durationMinutes: 60,
        },
      );

      expect(onReservationCreated)
        .toHaveBeenCalledWith(reservation);
    });

    it('shows the confirmed reservation reference', async () => {
      renderModal();

      await createReservation();

      expect(
        screen.getByText('Reservation #10'),
      ).toBeInTheDocument();
    });

    it('displays the confirming state', async () => {
      mockedReservation.mockImplementation(
        () => new Promise(() => {}),
      );

      renderModal();

      await selectValidReservation();

      fireEvent.click(confirmButton());

      expect(
        screen.getByRole('heading', {
          name: 'Confirming your reservation...',
        }),
      ).toBeInTheDocument();

      expect(
        screen.getByRole('button', { name: 'Close' }),
      ).toBeDisabled();

      expect(mockedReservation).toHaveBeenCalledTimes(1);
    });

    it.each([
      'INVALID_START_TIME',
      'INVALID_START_TIME_INCREMENT',
      'RESERVATION_IN_PAST',
      'INVALID_DURATION',
      'INVALID_RESOURCE_TYPE',
    ])(
      'displays validation error %s',
      async (code) => {
        mockedReservation.mockRejectedValueOnce(
          apiError(400, code),
        );

        renderModal();

        await selectValidReservation();

        fireEvent.click(confirmButton());

        await screen.findByRole('alert');

        expect(
          screen.getByRole('alert'),
        ).toHaveTextContent(
          i18n.t(`reservation:errors.${code}`),
        );

        expect(onReservationCreated)
          .not.toHaveBeenCalled();
      },
    );

    it('clears validation errors after changing duration', async () => {
      mockedReservation.mockRejectedValueOnce(
        apiError(400, 'INVALID_DURATION'),
      );

      renderModal();

      await selectValidReservation();

      fireEvent.click(confirmButton());

      await screen.findByRole('alert');

      fireEvent.change(
        screen.getByRole('combobox'),
        {
          target: { value: '45' },
        },
      );

      expect(
        screen.queryByRole('alert'),
      ).not.toBeInTheDocument();

      expect(confirmButton()).toBeDisabled();
    });

    it('handles unexpected network failures', async () => {
      mockedReservation.mockRejectedValueOnce(
        new Error('Network failed'),
      );

      renderModal();

      await selectValidReservation();

      fireEvent.click(confirmButton());

      expect(
        await screen.findByRole('alert'),
      ).toHaveTextContent(
        'Something went wrong. Please try again.',
      );
    });

    it('handles malformed API error responses', async () => {
      mockedReservation.mockRejectedValueOnce(
        new ApiError(500, 'invalid JSON'),
      );

      renderModal();

      await selectValidReservation();

      fireEvent.click(confirmButton());

      expect(
        await screen.findByRole('alert'),
      ).toHaveTextContent(
        'Something went wrong. Please try again.',
      );
    });

    it('handles API responses without an error code', async () => {
      mockedReservation.mockRejectedValueOnce(
        new ApiError(500, '{}'),
      );

      renderModal();

      await selectValidReservation();

      fireEvent.click(confirmButton());

      expect(
        await screen.findByRole('alert'),
      ).toHaveTextContent(
        'Something went wrong. Please try again.',
      );
    });
  });

  describe('booking conflicts', () => {
    it.each([
      'NO_AVAILABLE_RESOURCES',
      'RESERVATION_CONFLICT',
    ])(
      'refreshes availability after %s',
      async (code) => {
        mockedReservation.mockRejectedValueOnce(
          apiError(409, code),
        );

        renderModal();

        await selectValidReservation();

        fireEvent.click(confirmButton());

        expect(
          await screen.findByRole('heading', {
            name: 'That space is no longer available.',
          }),
        ).toBeInTheDocument();

        await waitFor(() => {
          expect(mockedSchedule)
            .toHaveBeenCalledTimes(2);
        });
      },
    );

    it('allows confirming an alternative resource', async () => {
      mockedReservation
        .mockRejectedValueOnce(
          apiError(409, 'NO_AVAILABLE_RESOURCES'),
        )
        .mockResolvedValueOnce({
          ...reservation,
          resourceId: 1,
          resourceType: 'Chair',
        });

      renderModal();

      await selectValidReservation();

      fireEvent.click(confirmButton());

      const alternative = await screen.findByRole(
        'button',
        {
          name: /Chair.*Same time, different resource/i,
        },
      );

      fireEvent.click(alternative);

      fireEvent.click(
        screen.getByRole('button', {
          name: 'Confirm alternative',
        }),
      );

      await screen.findByText("You're booked in.");

      expect(mockedReservation).toHaveBeenLastCalledWith(
        2,
        {
          resourceType: 'Chair',
          startTime: '2027-01-15T14:00:00.000Z',
          durationMinutes: 60,
        },
      );
    });

    it('allows returning to reservation details', async () => {
      mockedReservation.mockRejectedValueOnce(
        apiError(409, 'RESERVATION_CONFLICT'),
      );

      renderModal();

      await selectValidReservation();

      fireEvent.click(confirmButton());

      fireEvent.click(
        await screen.findByRole('button', {
          name: 'Choose another time',
        }),
      );

      expect(
        screen.getByRole('heading', {
          name: 'Make a reservation',
        }),
      ).toBeInTheDocument();

      expect(confirmButton()).toBeDisabled();
    });

    it('handles the absence of alternatives', async () => {
      mockedSchedule
        .mockResolvedValueOnce(resources)
        .mockResolvedValueOnce([]);

      mockedReservation.mockRejectedValueOnce(
        apiError(409, 'NO_AVAILABLE_RESOURCES'),
      );

      renderModal();

      await selectValidReservation();

      fireEvent.click(confirmButton());

      expect(
        await screen.findByText(
          'There are no immediate alternatives. Please choose another time or date.',
        ),
      ).toBeInTheDocument();
    });
  });

  describe('reservation notes', () => {
    it('saves an optional reservation note', async () => {
      renderModal();

      await createReservation();

      fireEvent.change(
        screen.getByRole('textbox'),
        {
          target: { value: 'Prepare the bed.' },
        },
      );

      fireEvent.click(
        screen.getByRole('button', {
          name: 'Save note',
        }),
      );

      expect(
        await screen.findByRole('heading', {
          name: 'All set for your appointment.',
        }),
      ).toBeInTheDocument();

      expect(mockedNote).toHaveBeenCalledWith(
        2,
        10,
        { note: 'Prepare the bed.' },
      );
    });

    it('trims whitespace before saving a note', async () => {
      renderModal();

      await createReservation();

      fireEvent.change(
        screen.getByRole('textbox'),
        {
          target: { value: '  Prepare the bed.  ' },
        },
      );

      fireEvent.click(
        screen.getByRole('button', {
          name: 'Save note',
        }),
      );

      await waitFor(() => {
        expect(mockedNote).toHaveBeenCalledWith(
          2,
          10,
          { note: 'Prepare the bed.' },
        );
      });
    });

    it('accepts a note containing 300 characters', async () => {
      renderModal();

      await createReservation();

      fireEvent.change(
        screen.getByRole('textbox'),
        {
          target: { value: 'a'.repeat(300) },
        },
      );

      expect(
        screen.getByRole('button', {
          name: 'Save note',
        }),
      ).toBeEnabled();
    });

    it('rejects notes exceeding 300 characters', async () => {
      renderModal();

      await createReservation();

      fireEvent.change(
        screen.getByRole('textbox'),
        {
          target: { value: 'a'.repeat(301) },
        },
      );

      expect(
        screen.getByRole('textbox'),
      ).toHaveAttribute('aria-invalid', 'true');

      expect(
        screen.getByRole('button', {
          name: 'Save note',
        }),
      ).toBeDisabled();

      expect(mockedNote).not.toHaveBeenCalled();

      expect(
        screen.getByText(
          /Remove 1 character/,
        ),
      ).toBeInTheDocument();
    });

    it('prevents saving whitespace-only notes', async () => {
      renderModal();

      await createReservation();

      fireEvent.change(
        screen.getByRole('textbox'),
        {
          target: { value: '   ' },
        },
      );

      expect(
        screen.getByRole('button', {
          name: 'Save note',
        }),
      ).toBeDisabled();
    });

    it('skips the note without cancelling the reservation', async () => {
      renderModal();

      await createReservation();

      fireEvent.click(
        screen.getByRole('button', {
          name: 'Skip for now',
        }),
      );

      expect(onClose).toHaveBeenCalledTimes(1);

      expect(onReservationCreated)
        .toHaveBeenCalledTimes(1);

      expect(mockedNote).not.toHaveBeenCalled();
    });

    it('handles a failed note without losing the reservation', async () => {
      mockedNote.mockRejectedValueOnce(
        apiError(400, 'NOTE_TOO_LONG'),
      );

      renderModal();

      await createReservation();

      fireEvent.change(
        screen.getByRole('textbox'),
        {
          target: { value: 'My note' },
        },
      );

      fireEvent.click(
        screen.getByRole('button', {
          name: 'Save note',
        }),
      );

      expect(
        await screen.findByRole('alert'),
      ).toHaveTextContent(
        'Your reservation is still confirmed.',
      );

      expect(
        screen.getByText('Reservation #10'),
      ).toBeInTheDocument();
    });

    it('clears a note error when the note changes', async () => {
      mockedNote.mockRejectedValueOnce(
        apiError(400, 'INVALID_NOTE'),
      );

      renderModal();

      await createReservation();

      fireEvent.change(
        screen.getByRole('textbox'),
        {
          target: { value: 'My note' },
        },
      );

      fireEvent.click(
        screen.getByRole('button', {
          name: 'Save note',
        }),
      );

      await screen.findByRole('alert');

      fireEvent.change(
        screen.getByRole('textbox'),
        {
          target: { value: 'Updated note' },
        },
      );

      expect(
        screen.queryByRole('alert'),
      ).not.toBeInTheDocument();
    });

    it('returns to the schedule after saving a note', async () => {
      renderModal();

      await createReservation();

      fireEvent.change(
        screen.getByRole('textbox'),
        {
          target: { value: 'My note' },
        },
      );

      fireEvent.click(
        screen.getByRole('button', {
          name: 'Save note',
        }),
      );

      fireEvent.click(
        await screen.findByRole('button', {
          name: 'Back to schedule',
        }),
      );

      expect(onClose).toHaveBeenCalledTimes(1);
    });
  });

  describe('closing and accessibility', () => {
    it('closes using the close button', async () => {
      renderModal();

      await waitForCalendar();

      fireEvent.click(
        screen.getByRole('button', {
          name: 'Close',
        }),
      );

      expect(onClose).toHaveBeenCalledTimes(1);
    });

    it('closes using the cancel button', async () => {
      renderModal();

      await waitForCalendar();

      fireEvent.click(
        screen.getByRole('button', {
          name: 'Cancel',
        }),
      );

      expect(onClose).toHaveBeenCalledTimes(1);
    });

    it('closes when Escape is pressed', async () => {
      renderModal();

      await waitForCalendar();

      fireEvent.keyDown(document, {
        key: 'Escape',
      });

      expect(onClose).toHaveBeenCalledTimes(1);
    });

    it('restores document scrolling after unmounting', async () => {
      document.body.style.overflow = 'auto';

      const { unmount } = renderModal();

      await waitForCalendar();

      expect(document.body.style.overflow).toBe('hidden');

      unmount();

      expect(document.body.style.overflow).toBe('auto');
    });
  });
});
