
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import ResourceSchedule from '@/pages/artist-resource-rental/reservation/pages/ResourceSchedule';
import { getResourceSchedule } from '@/pages/artist-resource-rental/reservation/helpers/resourceScheduleApi';
import { ApiError } from '@/shared/api/apiClient';
import { createTestI18n } from '@/test/i18nTestInstance';
import { I18nextProvider } from 'react-i18next';
import type { i18n as I18n } from 'i18next';

vi.mock(
  '@/pages/artist-resource-rental/reservation/helpers/resourceScheduleApi',
  () => ({
    getResourceSchedule: vi.fn(),
  }),
);

const mockedSchedule = vi.mocked(getResourceSchedule);

const resources = [
  {
    resourceId: 1,
    resourceType: 'Chair' as const,
    availabilityStatus: 'Available' as const,
    occupancies: [],
  },
  {
    resourceId: 2,
    resourceType: 'Bed' as const,
    availabilityStatus: 'Available' as const,
    occupancies: [],
  },
];

describe('ResourceSchedule', () => {
  let i18n: I18n;

  beforeEach(async () => {
    vi.resetAllMocks();

    i18n = await createTestI18n('en');

    mockedSchedule.mockResolvedValue(resources);
  });
  function renderSchedule() {
    return render(
      <I18nextProvider i18n={i18n}>
        <ResourceSchedule />
      </I18nextProvider>,
    );
  }

  it('loads resources from the API', async () => {
    renderSchedule();

    await waitFor(() => {
      expect(mockedSchedule).toHaveBeenCalled();
    });

    expect(await screen.findByText('Your space to create.'))
      .toBeInTheDocument();
  });

  it('switches between day and week views', async () => {
    const { container } = renderSchedule();

    // Wait for the initial weekly calendar to finish loading.
    await waitFor(() => {
        expect(
        container.querySelectorAll('.resource-calendar-day')
        ).toHaveLength(7);
    });

    // Switch to day view.
    fireEvent.click(screen.getByRole('button', { name: 'Day' }));

    await waitFor(() => {
        expect(
        container.querySelectorAll('.resource-calendar-day')
        ).toHaveLength(1);
    });

    // Switch back to week view.
    fireEvent.click(screen.getByRole('button', { name: 'Week' }));

    await waitFor(() => {
        expect(
        container.querySelectorAll('.resource-calendar-day')
        ).toHaveLength(7);
    });
    });

  it('filters Chairs and Beds independently', async () => {
    const { container } = renderSchedule();

    await waitFor(() => {
      expect(container.querySelector('.resource-calendar'))
        .toBeInTheDocument();
    });

    fireEvent.change(screen.getByRole('combobox'), {
      target: { value: 'Chair' },
    });

    expect(
      container.querySelectorAll('.resource-calendar-event--bed'),
    ).toHaveLength(0);

    fireEvent.change(screen.getByRole('combobox'), {
      target: { value: 'Bed' },
    });

    expect(screen.getByRole('combobox'))
      .toHaveValue('Bed');
  });

  it('refreshes the API data', async () => {
    renderSchedule();

    await waitFor(() => {
      expect(mockedSchedule).toHaveBeenCalledTimes(1);
    });

    fireEvent.click(screen.getByRole('button', {
      name: 'Refresh',
    }));

    await waitFor(() => {
      expect(mockedSchedule).toHaveBeenCalledTimes(2);
    });
  });

  it.each([
  [401, 'Sign in to view the schedule.'],
  [403, 'You do not have access to this schedule.'],
  [404, 'The resource schedule is temporarily unavailable. Please try again later.'],
])('handles HTTP %i errors', async (status, message) => {
  mockedSchedule.mockRejectedValue(new ApiError(status, ''));

  renderSchedule();

  expect(await screen.findByRole('alert'))
    .toHaveTextContent(message);
});

  it('handles unexpected API failures', async () => {
    mockedSchedule.mockRejectedValue(new Error('Network failed'));

    renderSchedule();

    expect(await screen.findByRole('alert'))
      .toHaveTextContent('Could not load the schedule.');
  });

  it('refreshes the schedule after a reservation is created', async () => {
  renderSchedule();

  await waitFor(() => {
    expect(mockedSchedule).toHaveBeenCalledTimes(1);
  });

  fireEvent(
    window,
    new CustomEvent('salonk:reservation-created'),
  );

  await waitFor(() => {
    expect(mockedSchedule).toHaveBeenCalledTimes(2);
  });
});

it('handles an empty resource schedule', async () => {
  mockedSchedule.mockResolvedValue([]);

  renderSchedule();

  await waitFor(() => {
    expect(mockedSchedule).toHaveBeenCalled();
  });

  expect(
    screen.queryByRole('alert'),
  ).not.toBeInTheDocument();
});

it('supports navigating between schedule dates', async () => {
  renderSchedule();

  await waitFor(() => {
    expect(mockedSchedule).toHaveBeenCalledTimes(1);
  });

  const initialRange = mockedSchedule.mock.calls[0];

  fireEvent.click(
    screen.getByRole('button', {
      name: /next/i,
    }),
  );

  await waitFor(() => {
    expect(mockedSchedule).toHaveBeenCalledTimes(2);
  });

  const updatedRange = mockedSchedule.mock.calls[1];

  expect(updatedRange[0]).not.toBe(initialRange[0]);
  expect(updatedRange[1]).not.toBe(initialRange[1]);
});

it('returns to the current date', async () => {
  renderSchedule();

  await waitFor(() => {
    expect(mockedSchedule).toHaveBeenCalledTimes(1);
  });

  const initialRange = mockedSchedule.mock.calls[0];

  fireEvent.click(
    screen.getByRole('button', {
      name: /next/i,
    }),
  );

  await waitFor(() => {
    expect(mockedSchedule).toHaveBeenCalledTimes(2);
  });

  fireEvent.click(
    screen.getByRole('button', {
      name: /today/i,
    }),
  );

  await waitFor(() => {
    expect(mockedSchedule).toHaveBeenCalledTimes(3);
  });

  expect(mockedSchedule.mock.calls[2][0])
    .toBe(initialRange[0]);

  expect(mockedSchedule.mock.calls[2][1])
    .toBe(initialRange[1]);
});
});
