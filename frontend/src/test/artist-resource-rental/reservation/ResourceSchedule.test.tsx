
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import ResourceSchedule from '@/pages/artist-resource-rental/reservation/pages/ResourceSchedule';
import { getResourceSchedule } from '@/pages/artist-resource-rental/reservation/helpers/resourceScheduleApi';
import { ApiError } from '@/shared/api/apiClient';

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    i18n: { language: 'en' },
  }),
}));

vi.mock('@/pages/artist-resource-rental/reservation/resourceScheduleApi', () => ({
  getResourceSchedule: vi.fn(),
}));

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
  beforeEach(() => {
    vi.resetAllMocks();
    mockedSchedule.mockResolvedValue(resources);
  });

  it('loads resources from the API', async () => {
    render(<ResourceSchedule />);

    await waitFor(() => {
      expect(mockedSchedule).toHaveBeenCalled();
    });

    expect(await screen.findByText('Your space to create.'))
      .toBeInTheDocument();
  });

  it('switches between day and week views', async () => {
    const { container } = render(<ResourceSchedule />);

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
    const { container } = render(<ResourceSchedule />);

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
    render(<ResourceSchedule />);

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

  render(<ResourceSchedule />);

  expect(await screen.findByRole('alert'))
    .toHaveTextContent(message);
});

  it('handles unexpected API failures', async () => {
    mockedSchedule.mockRejectedValue(new Error('Network failed'));

    render(<ResourceSchedule />);

    expect(await screen.findByRole('alert'))
      .toHaveTextContent('Could not load the schedule.');
  });
});
