import {
    cleanup,
    render,
    screen,
    within,
    waitFor,
} from '@testing-library/react';

import userEvent from '@testing-library/user-event';
import { I18nextProvider } from 'react-i18next';

import {
    createMemoryRouter,
    RouterProvider,
} from 'react-router-dom';

import {
    afterEach,
    beforeEach,
    describe,
    expect,
    it,
    vi,
} from 'vitest';

import { routes } from '@/app/Router';

import {
    AuthContext,
    signedOut,
    type AuthState,
} from '@/auth/AuthContext';

import {
    ROLES,
    type Role,
} from '@/auth/roles';

import { createTestI18n } from '@/test/i18nTestInstance';

import {
    getResourceSchedule,
    updateResourceAvailability,
} from '@/pages/artist-resource-rental/reservation/helpers/resourceScheduleApi';

import type { ResourceSchedule } from
    '@/pages/artist-resource-rental/reservation/helpers/resourceScheduleTypes';

vi.mock(
    '@/pages/artist-resource-rental/reservation/helpers/resourceScheduleApi',
    async importOriginal => {
        const actual = await importOriginal<
            typeof import(
            '@/pages/artist-resource-rental/reservation/helpers/resourceScheduleApi'
            )
        >();

        return {
            ...actual,
            getResourceSchedule: vi.fn(),
            updateResourceAvailability: vi.fn(),
        };
    },
);

const mockedSchedule = vi.mocked(getResourceSchedule);
const mockedUpdate = vi.mocked(updateResourceAvailability);

const resources: ResourceSchedule[] = [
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
];

function signedInAs(role: Role): AuthState {
    return {
        isLoading: false,
        isAuthenticated: true,
        role,
        getAccessToken: () =>
            Promise.resolve('token'),
    };
}

async function renderApp(
    auth: AuthState,
    language = 'en',
    path = '/owner/dashboard',
) {
    const i18n = await createTestI18n(language);

    const router = createMemoryRouter(routes, {
        initialEntries: [path],
    });

    const result = render(
        <I18nextProvider i18n={i18n}>
            <AuthContext.Provider value={auth}>
                <RouterProvider router={router} />
            </AuthContext.Provider>
        </I18nextProvider>,
    );

    return {
        ...result,
        router,
        user: userEvent.setup(),
    };
}

describe('Owner resource availability navigation', () => {
    beforeEach(() => {
        vi.resetAllMocks();

        mockedSchedule.mockResolvedValue(
            resources.map(resource => ({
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

    it('displays the resource management link inside the owner sidebar', async () => {
        await renderApp(signedInAs(ROLES.Owner));

        const sidebar = await screen.findByRole(
            'navigation',
            {
                name: 'Owner tools',
            },
        );

        const resourceLink = within(sidebar).getByRole(
            'link',
            {
                name: 'Manage resources',
            },
        );

        expect(resourceLink).toBeInTheDocument();

        expect(resourceLink).toHaveAttribute(
            'href',
            '/owner/resources',
        );

        const ownerContent =
            document.querySelector('.owner-content');

        expect(ownerContent).not.toBeNull();

        expect(
            within(ownerContent as HTMLElement)
                .queryByRole('button', {
                    name: 'Manage resources',
                }),
        ).not.toBeInTheDocument();

        expect(mockedSchedule).not.toHaveBeenCalled();
    });

    it('navigates to the dedicated resource management page', async () => {
        const { user, router } = await renderApp(
            signedInAs(ROLES.Owner),
        );

        await user.click(
            await screen.findByRole('link', {
                name: 'Manage resources',
            }),
        );

        expect(
            await screen.findByRole('heading', {
                level: 1,
                name: 'Manage resources',
            }),
        ).toBeInTheDocument();

        expect(
            await screen.findByRole('switch', {
                name: 'Availability of Bed #1',
            }),
        ).toBeInTheDocument();

        expect(screen.getAllByRole('switch'))
            .toHaveLength(2);

        expect(router.state.location.pathname)
            .toBe('/owner/resources');

        expect(
            screen.queryByRole('dialog'),
        ).not.toBeInTheDocument();
    });

    it('marks the resource management sidebar link as active', async () => {
        await renderApp(
            signedInAs(ROLES.Owner),
            'en',
            '/owner/resources',
        );

        expect(
            await screen.findByRole('link', {
                name: 'Manage resources',
            }),
        ).toHaveAttribute('aria-current', 'page');

        expect(
            screen.getByRole('link', {
                name: 'Owner Overview',
            }),
        ).not.toHaveAttribute('aria-current', 'page');
    });

    it('updates resource availability from the dedicated page', async () => {
        const { user } = await renderApp(
            signedInAs(ROLES.Owner),
            'en',
            '/owner/resources',
        );

        const resourceSwitch =
            await screen.findByRole('switch', {
                name: 'Availability of Bed #1',
            });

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
    });

    it('retrieves fresh availability when returning to the page', async () => {
        const { user } = await renderApp(
            signedInAs(ROLES.Owner),
            'en',
            '/owner/resources',
        );

        await screen.findByRole('switch', {
            name: 'Availability of Bed #1',
        });

        await user.click(
            screen.getByRole('link', {
                name: 'Owner Overview',
            }),
        );

        expect(
            await screen.findByRole('heading', {
                level: 1,
                name: 'Owner dashboard',
            }),
        ).toBeInTheDocument();

        mockedSchedule.mockResolvedValueOnce([
            {
                ...resources[0],
                availabilityStatus: 'Unavailable',
            },
            resources[1],
        ]);

        await user.click(
            screen.getByRole('link', {
                name: 'Manage resources',
            }),
        );

        expect(
            await screen.findByRole('switch', {
                name: 'Availability of Bed #1',
            }),
        ).toHaveAttribute('aria-checked', 'false');

        expect(mockedSchedule).toHaveBeenCalledTimes(2);
    });

    it('displays an error when the resource list cannot load', async () => {
        mockedSchedule.mockRejectedValueOnce(
            new Error('Network failure'),
        );

        await renderApp(
            signedInAs(ROLES.Owner),
            'en',
            '/owner/resources',
        );

        expect(
            await screen.findByRole('alert'),
        ).toHaveTextContent(
            'Could not load the schedule.',
        );

        expect(
            screen.queryByRole('switch'),
        ).not.toBeInTheDocument();
    });

    it.each([
        ROLES.Artist,
        ROLES.Client,
    ])('denies direct resource management access to %s', async role => {
        await renderApp(
            signedInAs(role),
            'en',
            '/owner/resources',
        );

        await screen.findByRole('alert');

        expect(
            screen.queryByRole('heading', {
                name: 'Manage resources',
            }),
        ).not.toBeInTheDocument();

        expect(
            screen.queryByRole('link', {
                name: 'Manage resources',
            }),
        ).not.toBeInTheDocument();

        expect(
            screen.queryByRole('switch'),
        ).not.toBeInTheDocument();

        expect(mockedSchedule).not.toHaveBeenCalled();
        expect(mockedUpdate).not.toHaveBeenCalled();
    });

    it('denies signed-out visitors access to resource management', async () => {
        await renderApp(
            signedOut,
            'en',
            '/owner/resources',
        );

        await screen.findByRole('alert');

        expect(
            screen.queryByRole('switch'),
        ).not.toBeInTheDocument();

        expect(mockedSchedule).not.toHaveBeenCalled();
        expect(mockedUpdate).not.toHaveBeenCalled();
    });

    it('localizes the sidebar and resource management page in French', async () => {
        const { user } = await renderApp(
            signedInAs(ROLES.Owner),
            'fr',
        );

        const sidebar = await screen.findByRole(
            'navigation',
            {
                name: 'Outils du propriétaire',
            },
        );

        await user.click(
            within(sidebar).getByRole('link', {
                name: 'Gérer les ressources',
            }),
        );

        expect(
            await screen.findByRole('heading', {
                level: 1,
                name: 'Gérer les ressources',
            }),
        ).toBeInTheDocument();

        expect(
            await screen.findByRole('switch', {
                name: 'Disponibilité de Lit #1',
            }),
        ).toBeInTheDocument();
    });
});