
import {
    describe,
    it,
    expect,
    vi,
    beforeEach,
    afterEach,
} from 'vitest';

import {
    render,
    screen,
    cleanup,
    waitFor,
    within,
} from '@testing-library/react';

import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { useTranslation } from 'react-i18next';

import OwnerSchedule from '@/pages/owner/schedule/OwnerSchedule';

import {
    getSchedule,
} from '@/pages/owner/schedule/scheduleApi';

import type {
    ScheduleResponse,
} from '@/pages/owner/schedule/scheduleTypes';

vi.mock('react-i18next', () => ({
    useTranslation: vi.fn(),
}));

vi.mock(
    '@/pages/owner/schedule/scheduleApi',
    () => ({
        getSchedule: vi.fn(),
    }),
);

const schedule: ScheduleResponse = {
    startDate: '2026-12-01',
    endDate: '2026-12-01',
    timeZone: 'America/Toronto',

    appointments: [
        {
            appointmentId: 'appointment-1',
            clientName: 'Sophie Tremblay',
            clientEmail: 'sophie@example.com',
            serviceNames: ['Maquillage'],
            serviceNamesFr: ['Maquillage'],
            serviceNamesEn: ['Makeup'],
            startTime: '2026-12-01T09:00:00-05:00',
            endTime: '2026-12-01T10:00:00-05:00',
            status: 'Confirmed',
        },
        {
            appointmentId: 'appointment-2',
            clientName: 'Emma Gagnon',
            clientEmail: 'emma@example.com',
            serviceNames: ['Manucure'],
            serviceNamesFr: ['Manucure'],
            serviceNamesEn: ['Manicure'],
            startTime: '2026-12-01T10:30:00-05:00',
            endTime: '2026-12-01T11:15:00-05:00',
            status: 'Pending',
        },
        {
            appointmentId: 'appointment-3',
            clientName: 'Olivia Roy',
            clientEmail: 'olivia@example.com',
            serviceNames: ['Coiffure'],
            serviceNamesFr: ['Coiffure'],
            serviceNamesEn: ['Hairstyling'],
            startTime: '2026-12-01T13:00:00-05:00',
            endTime: '2026-12-01T13:45:00-05:00',
            status: 'Cancelled',
        },
    ],

    timeSlots: [
        {
            startTime: '2026-12-01T09:00:00-05:00',
            endTime: '2026-12-01T09:15:00-05:00',
            isAvailable: false,
            unavailabilityReason: 'BOOKED',
        },
        {
            startTime: '2026-12-01T12:00:00-05:00',
            endTime: '2026-12-01T12:15:00-05:00',
            isAvailable: true,
            unavailabilityReason: null,
        },
        {
            startTime: '2026-12-01T17:00:00-05:00',
            endTime: '2026-12-01T17:15:00-05:00',
            isAvailable: false,
            unavailabilityReason: 'BLOCKED',
        },
    ],
};

function mockLanguage(language: string) {
    vi.mocked(useTranslation).mockReturnValue({
        t: (key: string) => key,
        i18n: {
            language,
        },
        ready: true,
    } as unknown as ReturnType<typeof useTranslation>);
}

function renderSchedule(view = 'day') {
    return render(
        <MemoryRouter
            initialEntries={[
                `/owner/schedule?date=2026-12-01&view=${view}`,
            ]}
        >
            <OwnerSchedule />
        </MemoryRouter>,
    );
}

describe('OwnerSchedule', () => {
    beforeEach(() => {
        vi.resetAllMocks();
        mockLanguage('fr');

        vi.mocked(getSchedule).mockResolvedValue(schedule);
    });

    afterEach(() => {
        cleanup();
    });

    it('loads the selected daily schedule', async () => {
        renderSchedule();

        expect(
            await screen.findByText('Sophie Tremblay'),
        ).toBeInTheDocument();

        expect(getSchedule).toHaveBeenCalledWith(
            '2026-12-01',
            'day',
            expect.any(AbortSignal),
        );
    });

    it('displays active appointments by default', async () => {
        renderSchedule();

        expect(
            await screen.findByText('Sophie Tremblay'),
        ).toBeInTheDocument();

        expect(
            screen.getByText('Emma Gagnon'),
        ).toBeInTheDocument();

        expect(
            screen.queryByText('Olivia Roy'),
        ).not.toBeInTheDocument();
    });

    it('displays all appointments when all statuses is selected', async () => {
        const user = userEvent.setup();

        renderSchedule();

        await screen.findByText('Sophie Tremblay');

        await user.selectOptions(
            screen.getByRole('combobox'),
            'all',
        );

        expect(
            screen.getByText('Olivia Roy'),
        ).toBeInTheDocument();
    });

    it('filters cancelled appointments', async () => {
        const user = userEvent.setup();

        renderSchedule();

        await screen.findByText('Sophie Tremblay');

        await user.selectOptions(
            screen.getByRole('combobox'),
            'Cancelled',
        );

        expect(
            screen.getByText('Olivia Roy'),
        ).toBeInTheDocument();

        expect(
            screen.queryByText('Sophie Tremblay'),
        ).not.toBeInTheDocument();
    });

    it('searches appointments by client name', async () => {
        const user = userEvent.setup();

        renderSchedule();

        await screen.findByText('Sophie Tremblay');

        await user.type(
            screen.getByRole('searchbox'),
            'Sophie',
        );

        expect(
            screen.getByText('Sophie Tremblay'),
        ).toBeInTheDocument();

        expect(
            screen.queryByText('Emma Gagnon'),
        ).not.toBeInTheDocument();
    });

    it('searches appointments by email', async () => {
        const user = userEvent.setup();

        renderSchedule();

        await screen.findByText('Sophie Tremblay');

        await user.type(
            screen.getByRole('searchbox'),
            'emma@example.com',
        );

        expect(
            screen.getByText('Emma Gagnon'),
        ).toBeInTheDocument();

        expect(
            screen.queryByText('Sophie Tremblay'),
        ).not.toBeInTheDocument();
    });

    it('displays an empty state when no appointments exist', async () => {
        vi.mocked(getSchedule).mockResolvedValue({
            ...schedule,
            appointments: [],
            timeSlots: [],
        });

        renderSchedule();

        expect(
            await screen.findByText('empty'),
        ).toBeInTheDocument();
    });

    it('displays French service names', async () => {
        renderSchedule();

        expect(
            await screen.findByText('Maquillage'),
        ).toBeInTheDocument();
    });

    it('displays English service names', async () => {
        mockLanguage('en');

        renderSchedule();

        expect(
            await screen.findByText('Makeup'),
        ).toBeInTheDocument();
    });

    it('switches to the weekly calendar', async () => {
        const user = userEvent.setup();

        renderSchedule();

        await screen.findByText('Sophie Tremblay');

        vi.mocked(getSchedule).mockResolvedValue({
            ...schedule,
            startDate: '2026-11-30',
            endDate: '2026-12-06',
        });

        await user.click(
            screen.getByRole('button', { name: 'week' }),
        );

        expect(
            await screen.findByRole('heading', {
                name: 'weeklyCalendar',
            }),
        ).toBeInTheDocument();

        expect(getSchedule).toHaveBeenLastCalledWith(
            '2026-12-01',
            'week',
            expect.any(AbortSignal),
        );
    });

    it('navigates to the next day', async () => {
        const user = userEvent.setup();

        renderSchedule();

        await screen.findByText('Sophie Tremblay');

        await user.click(
            screen.getByRole('button', { name: 'next' }),
        );

        await waitFor(() => {
            expect(getSchedule).toHaveBeenLastCalledWith(
                '2026-12-02',
                'day',
                expect.any(AbortSignal),
            );
        });
    });

    it('navigates to the previous day', async () => {
        const user = userEvent.setup();

        renderSchedule();

        await screen.findByText('Sophie Tremblay');

        await user.click(
            screen.getByRole('button', { name: 'previous' }),
        );

        await waitFor(() => {
            expect(getSchedule).toHaveBeenLastCalledWith(
                '2026-11-30',
                'day',
                expect.any(AbortSignal),
            );
        });
    });

    it('links to the saved appointment details', async () => {
        renderSchedule();

        const link = await screen.findByRole('link', {
            name: 'details: Sophie Tremblay',
        });

        expect(link).toHaveAttribute(
            'href',
            '/owner/schedule/appointments/appointment-1?date=2026-12-01&view=day',
        );
    });

    it('displays blocked periods', async () => {
        renderSchedule();

        expect(
            await screen.findByText('slots.BLOCKED'),
        ).toBeInTheDocument();
    });

    it('leaves available calendar slots uncluttered', async () => {
        const { container } = renderSchedule('week');

        await screen.findByRole('heading', {
            name: 'weeklyCalendar',
        });

        const calendar = container.querySelector(
            '.calendar-grid',
        );

        expect(calendar).not.toBeNull();

        expect(
            within(calendar as HTMLElement).queryByText(
                'slots.AVAILABLE',
            ),
        ).not.toBeInTheDocument();
    });

    it('displays an error when loading fails', async () => {
        vi.mocked(getSchedule).mockRejectedValue(
            new Error('HTTP_500'),
        );

        renderSchedule();

        expect(
            await screen.findByRole('alert'),
        ).toHaveTextContent('error');
    });

    it('displays an unauthorized message', async () => {
        vi.mocked(getSchedule).mockRejectedValue(
            new Error('HTTP_403'),
        );

        renderSchedule();

        expect(
            await screen.findByRole('alert'),
        ).toHaveTextContent('unauthorized');
    });

    it('refreshes and displays updated appointment data', async () => {
        const user = userEvent.setup();

        renderSchedule();

        await screen.findByText('Sophie Tremblay');

        vi.mocked(getSchedule).mockResolvedValue({
            ...schedule,
            appointments: [
                {
                    ...schedule.appointments[0],
                    clientName: 'Updated Client',
                },
            ],
        });

        await user.click(
            screen.getByRole('button', { name: 'refresh' }),
        );

        expect(
            await screen.findByText('Updated Client'),
        ).toBeInTheDocument();

        expect(
            screen.queryByText('Sophie Tremblay'),
        ).not.toBeInTheDocument();
    });
});
