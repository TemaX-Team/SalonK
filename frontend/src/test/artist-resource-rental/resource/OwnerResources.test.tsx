import {
    cleanup,
    render,
    screen,
    waitFor,
    within,
} from '@testing-library/react';

import userEvent from '@testing-library/user-event';
import { I18nextProvider } from 'react-i18next';

import {
    afterEach,
    beforeEach,
    describe,
    expect,
    it,
    vi,
} from 'vitest';

import { createTestI18n } from '@/test/i18nTestInstance';

import OwnerResources from
    '@/pages/artist-resource-rental/resource/owner/OwnerResources';

import {
    getResourceSchedule,
    updateResourceAvailability,
} from '@/pages/artist-resource-rental/reservation/helpers/resourceScheduleApi';

import type { ResourceSchedule } from
    '@/pages/artist-resource-rental/reservation/helpers/resourceScheduleTypes';

vi.mock(
    '@/pages/artist-resource-rental/reservation/helpers/resourceScheduleApi',
    () => ({
        getResourceSchedule: vi.fn(),
        updateResourceAvailability: vi.fn(),
    }),
);

const mockedSchedule = vi.mocked(getResourceSchedule);
const mockedUpdate = vi.mocked(updateResourceAvailability);

const initialResources: ResourceSchedule[] = [
    {
        resourceId: 1,
        resourceType: 'Bed',
        availabilityStatus: 'Available',
        occupancies: [],
    },
    {
        resourceId: 2,
        resourceType: 'Chair',
        availabilityStatus: 'Unavailable',
        occupancies: [],
    },
    {
        resourceId: 3,
        resourceType: 'Chair',
        availabilityStatus: 'Available',
        occupancies: [],
    },
];

async function renderPage(language = 'en') {
    const i18n = await createTestI18n(language);

    const result = render(
        <I18nextProvider i18n={i18n}>
            <OwnerResources />
        </I18nextProvider>,
    );

    return {
        ...result,
        user: userEvent.setup(),
    };
}

describe('OwnerResources', () => {
    beforeEach(() => {
        vi.resetAllMocks();

        mockedSchedule.mockResolvedValue(
            initialResources.map(resource => ({
                ...resource,
                occupancies: [...resource.occupancies],
            })),
        );

        mockedUpdate.mockResolvedValue(undefined);
    });

    afterEach(() => {
        cleanup();
        vi.restoreAllMocks();
    });

    it('displays all resources and their availability', async () => {
        await renderPage();

        expect(
            screen.getByRole('heading', {
                level: 1,
                name: 'Manage resources',
            }),
        ).toBeInTheDocument();

        await screen.findByRole('switch', {
            name: 'Availability of Bed #1',
        });

        expect(screen.getAllByRole('switch'))
            .toHaveLength(3);

        expect(
            screen.getByRole('switch', {
                name: 'Availability of Bed #1',
            }),
        ).toHaveAttribute('aria-checked', 'true');

        expect(
            screen.getByRole('switch', {
                name: 'Availability of Chair #2',
            }),
        ).toHaveAttribute('aria-checked', 'false');

        expect(
            screen.getByRole('switch', {
                name: 'Availability of Chair #3',
            }),
        ).toHaveAttribute('aria-checked', 'true');
    });

    it('marks an available resource as unavailable', async () => {
        const { user } = await renderPage();

        const resourceSwitch = await screen.findByRole(
            'switch',
            {
                name: 'Availability of Bed #1',
            },
        );

        await user.click(resourceSwitch);

        await waitFor(() => {
            expect(mockedUpdate).toHaveBeenCalledWith(
                1,
                'Unavailable',
            );

            expect(resourceSwitch).toHaveAttribute(
                'aria-checked',
                'false',
            );
        });

        expect(resourceSwitch)
            .not.toHaveClass('is-available');
    });

    it('marks an unavailable resource as available', async () => {
        const { user } = await renderPage();

        const resourceSwitch = await screen.findByRole(
            'switch',
            {
                name: 'Availability of Chair #2',
            },
        );

        await user.click(resourceSwitch);

        await waitFor(() => {
            expect(mockedUpdate).toHaveBeenCalledWith(
                2,
                'Available',
            );

            expect(resourceSwitch).toHaveAttribute(
                'aria-checked',
                'true',
            );
        });

        expect(resourceSwitch)
            .toHaveClass('is-available');
    });

    it('does not change other resources', async () => {
        const { user } = await renderPage();

        await user.click(
            await screen.findByRole('switch', {
                name: 'Availability of Bed #1',
            }),
        );

        await waitFor(() => {
            expect(
                screen.getByRole('switch', {
                    name: 'Availability of Bed #1',
                }),
            ).toHaveAttribute('aria-checked', 'false');
        });

        expect(
            screen.getByRole('switch', {
                name: 'Availability of Chair #2',
            }),
        ).toHaveAttribute('aria-checked', 'false');

        expect(
            screen.getByRole('switch', {
                name: 'Availability of Chair #3',
            }),
        ).toHaveAttribute('aria-checked', 'true');

        expect(mockedUpdate).toHaveBeenCalledOnce();
    });

    it('displays an error and preserves availability when the API fails', async () => {
        mockedUpdate.mockRejectedValueOnce(
            new Error('Network failure'),
        );

        const { user } = await renderPage();

        const resourceSwitch = await screen.findByRole(
            'switch',
            {
                name: 'Availability of Bed #1',
            },
        );

        await user.click(resourceSwitch);

        expect(
            await screen.findByRole('alert'),
        ).toHaveTextContent(
            'Unable to update resource availability. Please try again.',
        );

        expect(resourceSwitch).toHaveAttribute(
            'aria-checked',
            'true',
        );
    });

    it('prevents multiple updates while a request is pending', async () => {
        let finishUpdate!: () => void;

        const pending = new Promise<void>(resolve => {
            finishUpdate = resolve;
        });

        mockedUpdate.mockReturnValueOnce(pending);

        const { user } = await renderPage();

        await user.click(
            await screen.findByRole('switch', {
                name: 'Availability of Bed #1',
            }),
        );

        try {
            for (const resourceSwitch of
                screen.getAllByRole('switch')) {
                expect(resourceSwitch).toBeDisabled();
            }

            expect(
                screen.getByRole('button', {
                    name: /^Refresh$/,
                }),
            ).toBeDisabled();

            expect(
                screen.getByText('Saving...'),
            ).toBeInTheDocument();

            expect(mockedUpdate).toHaveBeenCalledOnce();
        } finally {
            finishUpdate();
        }

        await waitFor(() => {
            for (const resourceSwitch of
                screen.getAllByRole('switch')) {
                expect(resourceSwitch).toBeEnabled();
            }
        });
    });

    it('displays the French translations', async () => {
        await renderPage('fr');

        expect(
            screen.getByRole('heading', {
                level: 1,
                name: 'Gérer les ressources',
            }),
        ).toBeInTheDocument();

        const resourceList = await screen.findByRole('list');

        expect(
            within(resourceList).getByText('Lit #1'),
        ).toBeInTheDocument();

        expect(
            within(resourceList).getByText('Chaise #2'),
        ).toBeInTheDocument();

        expect(
            within(resourceList).getAllByText('Disponible'),
        ).toHaveLength(2);

        expect(
            within(resourceList).getByText('Indisponible'),
        ).toBeInTheDocument();

        expect(
            within(resourceList).getByRole('switch', {
                name: 'Disponibilité de Lit #1',
            }),
        ).toBeInTheDocument();
    });

    it('displays an empty state when there are no resources', async () => {
        mockedSchedule.mockResolvedValueOnce([]);

        await renderPage();

        expect(
            await screen.findByText('No resources found.'),
        ).toBeInTheDocument();

        expect(
            screen.queryByRole('switch'),
        ).not.toBeInTheDocument();
    });

    it('refreshes the resource availability list', async () => {
        const { user } = await renderPage();

        await screen.findByRole('switch', {
            name: 'Availability of Bed #1',
        });

        mockedSchedule.mockResolvedValueOnce([
            {
                ...initialResources[0],
                availabilityStatus: 'Unavailable',
            },
            initialResources[1],
            initialResources[2],
        ]);

        await user.click(
            screen.getByRole('button', {
                name: /^Refresh$/,
            }),
        );

        expect(
            await screen.findByRole('switch', {
                name: 'Availability of Bed #1',
            }),
        ).toHaveAttribute('aria-checked', 'false');

        expect(mockedSchedule).toHaveBeenCalledTimes(2);
    });

    it('shows active styling without a sliding circle', async () => {
        await renderPage();

        const available = await screen.findByRole(
            'switch',
            {
                name: 'Availability of Bed #1',
            },
        );

        const unavailable = screen.getByRole('switch', {
            name: 'Availability of Chair #2',
        });

        expect(available).toHaveClass(
            'owner-resource-switch',
            'is-available',
        );

        expect(unavailable)
            .not.toHaveClass('is-available');

        expect(available.childElementCount).toBe(0);
        expect(unavailable.childElementCount).toBe(0);
    });

    it('displays a loading state while retrieving resources', async () => {
        let finishLoading!: (
            resources: ResourceSchedule[],
        ) => void;

        const pending = new Promise<ResourceSchedule[]>(
            resolve => {
                finishLoading = resolve;
            },
        );

        mockedSchedule.mockReturnValueOnce(pending);

        await renderPage();

        try {
            expect(
                screen.getByRole('status'),
            ).toHaveTextContent('Loading schedule...');

            expect(
                screen.queryByRole('switch'),
            ).not.toBeInTheDocument();
        } finally {
            finishLoading(initialResources);
        }

        expect(
            await screen.findByRole('switch', {
                name: 'Availability of Bed #1',
            }),
        ).toBeInTheDocument();
    });

    it('allows retrying after the resource list fails to load', async () => {
        mockedSchedule.mockRejectedValueOnce(
            new Error('Network failure'),
        );

        const { user } = await renderPage();

        expect(
            await screen.findByRole('alert'),
        ).toHaveTextContent(
            'Could not load the schedule.',
        );

        await user.click(
            screen.getByRole('button', {
                name: 'Try again',
            }),
        );

        expect(
            await screen.findByRole('switch', {
                name: 'Availability of Bed #1',
            }),
        ).toBeInTheDocument();

        expect(
            screen.queryByRole('alert'),
        ).not.toBeInTheDocument();

        expect(mockedSchedule).toHaveBeenCalledTimes(2);
    });
});