
import { describe, expect, it, vi } from 'vitest';

import {
    render,
    screen,
    fireEvent,
} from '@testing-library/react';

import ResourceCalendar from '@/pages/artist-resource-rental/reservation/components/ResourceCalendar';

import type { ResourceSchedule } from '@/pages/artist-resource-rental/reservation/helpers/resourceScheduleTypes';

import { AuthContext, signedOut } from '@/auth/AuthContext';
import { ROLES } from '@/auth/roles';

const resources: ResourceSchedule[] = [
    {
        resourceId: 1,
        resourceType: 'Chair',
        availabilityStatus: 'Available',
        occupancies: [
            {
                referenceId: 10,
                source: 'Reservation',
                startTime: '2026-12-08T14:00:00Z',
                endTime: '2026-12-08T15:00:00Z',
                isMine: true,
            },
        ],
    },
    {
        resourceId: 2,
        resourceType: 'Bed',
        availabilityStatus: 'Available',
        occupancies: [
            {
                referenceId: 20,
                source: 'Reservation',
                startTime: '2026-12-08T16:00:00Z',
                endTime: '2026-12-08T17:00:00Z',
                isMine: false,
            },
        ],
    },
];

describe('ResourceCalendar', () => {
    // =========================================
    // Existing calendar tests
    // =========================================

    it('displays Chair and Bed reservations', () => {
        const { container } = render(
            <ResourceCalendar
                dates={['2026-12-08']}
                resources={resources}
                locale="en-CA"
                view="day"
            />,
        );

        expect(
            container.querySelectorAll(
                '.resource-calendar-event',
            ),
        ).toHaveLength(2);
    });

    it('highlights only my reservation', () => {
        const { container } = render(
            <ResourceCalendar
                dates={['2026-12-08']}
                resources={resources}
                locale="en-CA"
                view="day"
            />,
        );

        const owned = container.querySelectorAll(
            '.resource-calendar-event--mine',
        );

        expect(owned).toHaveLength(1);

        expect(owned[0]).toHaveTextContent(
            'My reservation',
        );

        expect(
            container.querySelectorAll(
                '.resource-calendar-event--bed.resource-calendar-event--mine',
            ),
        ).toHaveLength(0);
    });

    it('translates ownership labels to French', () => {
        render(
            <ResourceCalendar
                dates={['2026-12-08']}
                resources={resources}
                locale="fr-CA"
                view="day"
            />,
        );

        expect(
            screen.getByText('Ma réservation'),
        ).toBeInTheDocument();
    });

    it('shows unavailable resources without reservation events', () => {
        const unavailable: ResourceSchedule[] = [
            {
                resourceId: 3,
                resourceType: 'Bed',
                availabilityStatus: 'Unavailable',
                occupancies: [],
            },
        ];

        const { container } = render(
            <ResourceCalendar
                dates={['2026-12-08']}
                resources={unavailable}
                locale="en-CA"
                view="day"
            />,
        );

        expect(
            container.querySelector(
                '.resource-calendar-unavailable',
            ),
        ).toHaveTextContent('Unavailable');

        expect(
            container.querySelector(
                '.resource-calendar-event',
            ),
        ).not.toBeInTheDocument();
    });

    it('shows a message when no resources exist', () => {
        render(
            <ResourceCalendar
                dates={['2026-12-08']}
                resources={[]}
                locale="en-CA"
                view="day"
            />,
        );

        expect(
            screen.getByRole('status'),
        ).toHaveTextContent('No resources found.');
    });

    it('does not display reservations outside business hours', () => {
        const outside: ResourceSchedule[] = [
            {
                ...resources[0],
                occupancies: [
                    {
                        referenceId: 30,
                        source: 'Reservation',
                        startTime: '2026-12-08T02:00:00Z',
                        endTime: '2026-12-08T03:00:00Z',
                    },
                ],
            },
        ];

        const { container } = render(
            <ResourceCalendar
                dates={['2026-12-08']}
                resources={outside}
                locale="en-CA"
                view="day"
            />,
        );

        expect(
            container.querySelector(
                '.resource-calendar-event',
            ),
        ).not.toBeInTheDocument();
    });

    it('supports a seven-day calendar', () => {
        const { container } = render(
            <ResourceCalendar
                dates={[
                    '2026-12-07',
                    '2026-12-08',
                    '2026-12-09',
                    '2026-12-10',
                    '2026-12-11',
                    '2026-12-12',
                    '2026-12-13',
                ]}
                resources={resources}
                locale="en-CA"
                view="week"
            />,
        );

        expect(
            container.querySelectorAll(
                '.resource-calendar-day',
            ),
        ).toHaveLength(7);
    });

    it('opens only the signed-in artist reservation', () => {
        const onReservationClick = vi.fn();

        render(
            <ResourceCalendar
                dates={['2026-12-08']}
                resources={resources}
                locale="en-CA"
                view="day"
                onReservationClick={onReservationClick}
            />,
        );

        fireEvent.click(
            screen.getByRole('button', {
                name: /my reservation/i,
            }),
        );

        expect(
            onReservationClick,
        ).toHaveBeenCalledTimes(1);

        expect(
            onReservationClick,
        ).toHaveBeenCalledWith(
            resources[0].occupancies[0],
            resources[0],
        );
    });

    it('does not allow opening other reservations or appointments', () => {
        const onReservationClick = vi.fn();

        const testResources: ResourceSchedule[] = [
            ...resources,
            {
                resourceId: 3,
                resourceType: 'Chair',
                availabilityStatus: 'Available',
                occupancies: [
                    {
                        referenceId: 30,
                        source: 'Appointment',
                        startTime: '2026-12-08T17:00:00Z',
                        endTime: '2026-12-08T18:00:00Z',
                        isMine: false,
                    },
                ],
            },
        ];

        const { container } = render(
            <ResourceCalendar
                dates={['2026-12-08']}
                resources={testResources}
                locale="en-CA"
                view="day"
                onReservationClick={onReservationClick}
            />,
        );

        const nonClickableEvents =
            container.querySelectorAll(
                '.resource-calendar-event:not(.resource-calendar-event--mine)',
            );

        expect(nonClickableEvents).toHaveLength(2);

        nonClickableEvents.forEach(event => {
            expect(event.tagName).toBe('DIV');

            fireEvent.click(event);
        });

        expect(
            onReservationClick,
        ).not.toHaveBeenCalled();

        expect(
            screen.getAllByRole('button'),
        ).toHaveLength(1);
    });

    it('allows the owner to open all artist reservations', () => {
        const onReservationClick = vi.fn();

        render(
            <AuthContext.Provider
                value={{
                    ...signedOut,
                    isAuthenticated: true,
                    role: ROLES.Owner,
                }}
            >
                <ResourceCalendar
                    dates={['2026-12-08']}
                    resources={resources}
                    locale="en-CA"
                    view="day"
                    onReservationClick={onReservationClick}
                />
            </AuthContext.Provider>,
        );

        const reservations =
            screen.getAllByRole('button');

        expect(reservations).toHaveLength(2);

        fireEvent.click(reservations[0]);
        fireEvent.click(reservations[1]);

        expect(
            onReservationClick,
        ).toHaveBeenCalledTimes(2);

        expect(
            onReservationClick,
        ).toHaveBeenNthCalledWith(
            1,
            resources[0].occupancies[0],
            resources[0],
        );

        expect(
            onReservationClick,
        ).toHaveBeenNthCalledWith(
            2,
            resources[1].occupancies[0],
            resources[1],
        );
    });

    it('does not allow the owner to open client appointments', () => {
        const onReservationClick = vi.fn();

        const testResources: ResourceSchedule[] = [
            {
                resourceId: 3,
                resourceType: 'Chair',
                availabilityStatus: 'Available',
                occupancies: [
                    {
                        referenceId: 30,
                        source: 'Appointment',
                        startTime: '2026-12-08T15:00:00Z',
                        endTime: '2026-12-08T16:00:00Z',
                        isMine: false,
                    },
                ],
            },
        ];

        const { container } = render(
            <AuthContext.Provider
                value={{
                    ...signedOut,
                    isAuthenticated: true,
                    role: ROLES.Owner,
                }}
            >
                <ResourceCalendar
                    dates={['2026-12-08']}
                    resources={testResources}
                    locale="en-CA"
                    view="day"
                    onReservationClick={onReservationClick}
                />
            </AuthContext.Provider>,
        );

        const appointment = container.querySelector(
            '.resource-calendar-event',
        );

        expect(appointment).toBeInTheDocument();
        expect(appointment?.tagName).toBe('DIV');

        fireEvent.click(appointment!);

        expect(
            onReservationClick,
        ).not.toHaveBeenCalled();

        expect(
            screen.queryByRole('button'),
        ).not.toBeInTheDocument();
    });

    // =========================================
    // Compact reservation display tests
    // =========================================

    it('provides English resource abbreviations', () => {
        const { container } = render(
            <ResourceCalendar
                dates={['2026-12-08']}
                resources={resources}
                locale="en-CA"
                view="day"
            />,
        );

        const chair = container.querySelector(
            '.resource-calendar-event--chair .resource-event-compact',
        );

        const bed = container.querySelector(
            '.resource-calendar-event--bed .resource-event-compact',
        );

        expect(chair).toHaveTextContent(/^C$/);
        expect(bed).toHaveTextContent(/^B$/);
    });

    it('provides French resource abbreviations', () => {
        const { container } = render(
            <ResourceCalendar
                dates={['2026-12-08']}
                resources={resources}
                locale="fr-CA"
                view="day"
            />,
        );

        const chair = container.querySelector(
            '.resource-calendar-event--chair .resource-event-compact',
        );

        const bed = container.querySelector(
            '.resource-calendar-event--bed .resource-event-compact',
        );

        expect(chair).toHaveTextContent(/^C$/);
        expect(bed).toHaveTextContent(/^L$/);
    });

    it('preserves full reservation information', () => {
        const { container } = render(
            <ResourceCalendar
                dates={['2026-12-08']}
                resources={resources}
                locale="en-CA"
                view="day"
            />,
        );

        const chair = container.querySelector(
            '.resource-calendar-event--chair .resource-event-full',
        );

        const bed = container.querySelector(
            '.resource-calendar-event--bed .resource-event-full',
        );

        expect(chair).toHaveTextContent(
            'My reservation',
        );

        expect(bed).toHaveTextContent(
            'Bed · Reserved',
        );

        expect(
            chair?.querySelector('span'),
        ).not.toBeEmptyDOMElement();

        expect(
            bed?.querySelector('span'),
        ).not.toBeEmptyDOMElement();

        expect(
            chair?.querySelector('small'),
        ).toHaveTextContent('Reservation');
    });

    it('preserves reservation details in the tooltip', () => {
        const { container } = render(
            <ResourceCalendar
                dates={['2026-12-08']}
                resources={resources}
                locale="en-CA"
                view="day"
            />,
        );

        const chair = container.querySelector(
            '.resource-calendar-event--chair',
        );

        const bed = container.querySelector(
            '.resource-calendar-event--bed',
        );

        expect(chair).toHaveAttribute(
            'title',
            expect.stringContaining(
                'Chair #1 · Reservation #10',
            ),
        );

        expect(bed).toHaveAttribute(
            'title',
            expect.stringContaining(
                'Bed #2 · Reservation #20',
            ),
        );
    });

    it('preserves the accessible name of clickable reservations', () => {
        render(
            <ResourceCalendar
                dates={['2026-12-08']}
                resources={resources}
                locale="en-CA"
                view="day"
            />,
        );

        const reservation = screen.getByRole(
            'button',
            {
                name: /my reservation/i,
            },
        );

        expect(reservation).toHaveAccessibleName(
            /My reservation.*Chair #1.*Reservation #10/i,
        );
    });

    it('hides compact abbreviations from screen readers', () => {
        const { container } = render(
            <ResourceCalendar
                dates={['2026-12-08']}
                resources={resources}
                locale="en-CA"
                view="day"
            />,
        );

        const compactLabels =
            container.querySelectorAll(
                '.resource-event-compact',
            );

        expect(compactLabels).toHaveLength(2);

        compactLabels.forEach(label => {
            expect(label).toHaveAttribute(
                'aria-hidden',
                'true',
            );
        });
    });

    it('allows clicking the compact content of an owned reservation', () => {
        const onReservationClick = vi.fn();

        const { container } = render(
            <ResourceCalendar
                dates={['2026-12-08']}
                resources={resources}
                locale="en-CA"
                view="day"
                onReservationClick={onReservationClick}
            />,
        );

        const compact = container.querySelector(
            '.resource-calendar-event--mine .resource-event-compact',
        );

        expect(compact).toBeInTheDocument();

        fireEvent.click(compact!);

        expect(
            onReservationClick,
        ).toHaveBeenCalledOnce();

        expect(
            onReservationClick,
        ).toHaveBeenCalledWith(
            resources[0].occupancies[0],
            resources[0],
        );
    });

    it('does not make another artist compact reservation clickable', () => {
        const onReservationClick = vi.fn();

        const { container } = render(
            <ResourceCalendar
                dates={['2026-12-08']}
                resources={resources}
                locale="en-CA"
                view="day"
                onReservationClick={onReservationClick}
            />,
        );

        const compact = container.querySelector(
            '.resource-calendar-event--bed .resource-event-compact',
        );

        expect(compact).toBeInTheDocument();

        fireEvent.click(compact!);

        expect(
            onReservationClick,
        ).not.toHaveBeenCalled();
    });

    it('allows the owner to click compact reservations', () => {
        const onReservationClick = vi.fn();

        const { container } = render(
            <AuthContext.Provider
                value={{
                    ...signedOut,
                    isAuthenticated: true,
                    role: ROLES.Owner,
                }}
            >
                <ResourceCalendar
                    dates={['2026-12-08']}
                    resources={resources}
                    locale="en-CA"
                    view="day"
                    onReservationClick={onReservationClick}
                />
            </AuthContext.Provider>,
        );

        const compact = container.querySelector(
            '.resource-calendar-event--bed .resource-event-compact',
        );

        expect(compact).toBeInTheDocument();

        fireEvent.click(compact!);

        expect(
            onReservationClick,
        ).toHaveBeenCalledOnce();

        expect(
            onReservationClick,
        ).toHaveBeenCalledWith(
            resources[1].occupancies[0],
            resources[1],
        );
    });

    it.each([
        ['en-CA', 'C', 'B'],
        ['fr-CA', 'C', 'L'],
    ])(
        'provides localized unavailable resource abbreviations in %s',
        (locale, chairLabel, bedLabel) => {
            const unavailable: ResourceSchedule[] = [
                {
                    resourceId: 1,
                    resourceType: 'Chair',
                    availabilityStatus: 'Unavailable',
                    occupancies: [],
                },
                {
                    resourceId: 2,
                    resourceType: 'Bed',
                    availabilityStatus: 'Unavailable',
                    occupancies: [],
                },
            ];

            const { container } = render(
                <ResourceCalendar
                    dates={['2026-12-08']}
                    resources={unavailable}
                    locale={locale}
                    view="day"
                />,
            );

            const labels =
                container.querySelectorAll(
                    '.resource-unavailable-compact',
                );

            expect(labels).toHaveLength(2);

            expect(labels[0]).toHaveTextContent(
                chairLabel,
            );

            expect(labels[1]).toHaveTextContent(
                bedLabel,
            );
        },
    );

    it('preserves full unavailable resource information', () => {
        const unavailable: ResourceSchedule[] = [
            {
                resourceId: 5,
                resourceType: 'Bed',
                availabilityStatus: 'Unavailable',
                occupancies: [],
            },
        ];

        const { container } = render(
            <ResourceCalendar
                dates={['2026-12-08']}
                resources={unavailable}
                locale="en-CA"
                view="day"
            />,
        );

        const indicator = container.querySelector(
            '.resource-calendar-unavailable',
        );

        expect(indicator).toHaveAttribute(
            'title',
            'Bed #5: Unavailable',
        );

        expect(
            indicator?.querySelector(
                '.resource-unavailable-full',
            ),
        ).toHaveTextContent(
            'Bed #5 · Unavailable',
        );

        expect(
            indicator?.querySelector(
                '.resource-unavailable-compact',
            ),
        ).toHaveAttribute('aria-hidden', 'true');
    });

    it('renders compact labels for client appointments', () => {
        const appointments: ResourceSchedule[] = [
            {
                resourceId: 3,
                resourceType: 'Bed',
                availabilityStatus: 'Available',
                occupancies: [
                    {
                        referenceId: 30,
                        source: 'Appointment',
                        startTime: '2026-12-08T15:00:00Z',
                        endTime: '2026-12-08T16:00:00Z',
                    },
                ],
            },
        ];

        const { container } = render(
            <ResourceCalendar
                dates={['2026-12-08']}
                resources={appointments}
                locale="fr-CA"
                view="day"
            />,
        );

        expect(
            container.querySelector(
                '.resource-event-compact',
            ),
        ).toHaveTextContent(/^L$/);

        expect(
            container.querySelector(
                '.resource-event-full',
            ),
        ).toHaveTextContent('Rendez-vous');

        expect(
            screen.queryByRole('button'),
        ).not.toBeInTheDocument();
    });

    it.each(['day', 'week'] as const)(
        'renders compact content in %s view',
        view => {
            const { container } = render(
                <ResourceCalendar
                    dates={['2026-12-08']}
                    resources={resources}
                    locale="en-CA"
                    view={view}
                />,
            );

            expect(
                container.querySelectorAll(
                    '.resource-event-full',
                ),
            ).toHaveLength(2);

            expect(
                container.querySelectorAll(
                    '.resource-event-compact',
                ),
            ).toHaveLength(2);
        },
    );

    it('supports a large number of resources', () => {
        const manyResources: ResourceSchedule[] =
            Array.from(
                { length: 20 },
                (_, index) => ({
                    resourceId: index + 1,
                    resourceType:
                        index % 2 === 0 ? 'Chair' : 'Bed',
                    availabilityStatus: 'Available',
                    occupancies: [
                        {
                            referenceId: index + 100,
                            source: 'Reservation',
                            startTime: '2026-12-08T14:00:00Z',
                            endTime: '2026-12-08T15:00:00Z',
                            isMine: false,
                        },
                    ],
                }),
            );

        const { container } = render(
            <ResourceCalendar
                dates={['2026-12-08']}
                resources={manyResources}
                locale="en-CA"
                view="day"
            />,
        );

        const events = Array.from(
            container.querySelectorAll<HTMLElement>(
                '.resource-calendar-event',
            ),
        );

        expect(events).toHaveLength(20);

        expect(
            container.querySelectorAll(
                '.resource-event-compact',
            ),
        ).toHaveLength(20);

        expect(
            container.querySelectorAll(
                '.resource-calendar-event--chair',
            ),
        ).toHaveLength(10);

        expect(
            container.querySelectorAll(
                '.resource-calendar-event--bed',
            ),
        ).toHaveLength(10);

        const positions = events.map(
            event => event.style.left,
        );

        expect(
            positions.every(position => position !== ''),
        ).toBe(true);

        expect(
            new Set(positions).size,
        ).toBe(20);

        expect(
            container.querySelectorAll(
                '.resource-calendar-event--chair .resource-event-compact',
            ),
        ).toHaveLength(10);

        expect(
            container.querySelectorAll(
                '.resource-calendar-event--bed .resource-event-compact',
            ),
        ).toHaveLength(10);
    });

    it('displays a newly added resource after receiving updated schedule data', () => {
        const { container, rerender } = render(
            <ResourceCalendar
                dates={['2026-12-08']}
                resources={resources}
                locale="en-CA"
                view="day"
            />,
        );

        expect(
            container.querySelectorAll(
                '.resource-calendar-event',
            ),
        ).toHaveLength(2);

        const updatedResources: ResourceSchedule[] = [
            ...resources,
            {
                resourceId: 3,
                resourceType: 'Bed',
                availabilityStatus: 'Available',
                occupancies: [
                    {
                        referenceId: 30,
                        source: 'Reservation',
                        startTime: '2026-12-08T14:00:00Z',
                        endTime: '2026-12-08T15:00:00Z',
                        isMine: false,
                    },
                ],
            },
        ];

        rerender(
            <ResourceCalendar
                dates={['2026-12-08']}
                resources={updatedResources}
                locale="en-CA"
                view="day"
            />,
        );

        expect(
            container.querySelectorAll(
                '.resource-calendar-event',
            ),
        ).toHaveLength(3);

        expect(
            container.querySelectorAll(
                '.resource-calendar-event--bed',
            ),
        ).toHaveLength(2);

        expect(
            container.querySelector(
                '[title*="Bed #3 · Reservation #30"]',
            ),
        ).toBeInTheDocument();
    });
});
