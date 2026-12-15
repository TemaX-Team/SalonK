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
    type AuthState,
} from '@/auth/AuthContext';

import {
    ROLES,
    type Role,
} from '@/auth/roles';

import { createTestI18n } from
    '@/test/i18nTestInstance';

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

const mockedSchedule = vi.mocked(
    getResourceSchedule,
);

const mockedUpdate = vi.mocked(
    updateResourceAvailability,
);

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

const originalShowModal = Object.getOwnPropertyDescriptor(
    HTMLDialogElement.prototype,
    'showModal',
);

const originalClose = Object.getOwnPropertyDescriptor(
    HTMLDialogElement.prototype,
    'close',
);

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
    role: Role,
    language = 'en',
) {
    const i18n = await createTestI18n(language);

    const router = createMemoryRouter(routes, {
        initialEntries: ['/owner/dashboard'],
    });

    const result = render(
        <I18nextProvider i18n={i18n}>
            <AuthContext.Provider
                value={signedInAs(role)}
            >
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

describe('Owner resource availability', () => {
    beforeEach(() => {
        vi.resetAllMocks();

        mockedSchedule.mockResolvedValue(resources);
        mockedUpdate.mockResolvedValue(undefined);

        Object.defineProperty(
            HTMLDialogElement.prototype,
            'showModal',
            {
                configurable: true,
                writable: true,
                value: vi.fn(function (
                    this: HTMLDialogElement,
                ) {
                    this.setAttribute('open', '');
                }),
            },
        );

        Object.defineProperty(
            HTMLDialogElement.prototype,
            'close',
            {
                configurable: true,
                writable: true,
                value: vi.fn(function (
                    this: HTMLDialogElement,
                ) {
                    this.removeAttribute('open');
                }),
            },
        );
    });

    afterEach(() => {
        cleanup();

        if (originalShowModal) {
            Object.defineProperty(
                HTMLDialogElement.prototype,
                'showModal',
                originalShowModal,
            );
        } else {
            Reflect.deleteProperty(
                HTMLDialogElement.prototype,
                'showModal',
            );
        }

        if (originalClose) {
            Object.defineProperty(
                HTMLDialogElement.prototype,
                'close',
                originalClose,
            );
        } else {
            Reflect.deleteProperty(
                HTMLDialogElement.prototype,
                'close',
            );
        }

        vi.restoreAllMocks();
    });

    it('displays the management action inside the owner sidebar', async () => {
        await renderApp(ROLES.Owner);

        const sidebar = await screen.findByRole(
            'navigation',
            {
                name: 'Owner tools',
            },
        );

        expect(
            within(sidebar).getByRole('button', {
                name: 'Manage resources',
            }),
        ).toBeInTheDocument();

        const ownerContent =
            document.querySelector('.owner-content');

        expect(ownerContent).not.toBeNull();

        expect(
            within(ownerContent as HTMLElement)
                .queryByRole('button', {
                    name: 'Manage resources',
                }),
        ).not.toBeInTheDocument();
    });

    it('opens the modal without navigating away from the dashboard', async () => {
        const { user, router } =
            await renderApp(ROLES.Owner);

        await user.click(
            await screen.findByRole('button', {
                name: 'Manage resources',
            }),
        );

        expect(
            await screen.findByRole('dialog', {
                name: 'Manage resource availability',
            }),
        ).toBeInTheDocument();

        expect(
            screen.getAllByRole('switch'),
        ).toHaveLength(2);

        expect(router.state.location.pathname)
            .toBe('/owner/dashboard');

        expect(mockedSchedule)
            .toHaveBeenCalledOnce();
    });

    it('updates the displayed resource after a successful change', async () => {
        const { user } =
            await renderApp(ROLES.Owner);

        await user.click(
            await screen.findByRole('button', {
                name: 'Manage resources',
            }),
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

    it('retrieves fresh availability each time the modal is opened', async () => {
        const { user } =
            await renderApp(ROLES.Owner);

        const manageButton =
            await screen.findByRole('button', {
                name: 'Manage resources',
            });

        await user.click(manageButton);

        const dialog =
            await screen.findByRole('dialog');

        const closeButtons = within(dialog)
            .getAllByRole('button', {
                name: /^Close$/,
            });

        await user.click(
            closeButtons[closeButtons.length - 1],
        );

        await waitFor(() => {
            expect(
                screen.queryByRole('dialog'),
            ).not.toBeInTheDocument();
        });

        mockedSchedule.mockResolvedValueOnce([
            {
                ...resources[0],
                availabilityStatus: 'Unavailable',
            },
            resources[1],
        ]);

        await user.click(manageButton);

        expect(
            await screen.findByRole('switch', {
                name: 'Availability of Bed #1',
            }),
        ).toHaveAttribute('aria-checked', 'false');

        expect(mockedSchedule)
            .toHaveBeenCalledTimes(2);
    });

    it('displays an error if the resource list cannot load', async () => {
        mockedSchedule.mockRejectedValueOnce(
            new Error('Network failure'),
        );

        const { user } =
            await renderApp(ROLES.Owner);

        await user.click(
            await screen.findByRole('button', {
                name: 'Manage resources',
            }),
        );

        const sidebar = screen.getByRole(
            'navigation',
            {
                name: 'Owner tools',
            },
        );

        expect(
            await within(sidebar).findByRole('alert'),
        ).toHaveTextContent(
            'Could not load the schedule.',
        );

        expect(
            screen.queryByRole('dialog'),
        ).not.toBeInTheDocument();
    });

    it.each([
        ROLES.Artist,
        ROLES.Client,
    ])('does not allow %s to manage resources', async role => {
        await renderApp(role);

        await screen.findByRole('alert');

        expect(
            screen.queryByRole('button', {
                name: 'Manage resources',
            }),
        ).not.toBeInTheDocument();

        expect(mockedSchedule)
            .not.toHaveBeenCalled();

        expect(mockedUpdate)
            .not.toHaveBeenCalled();
    });

    it('localizes the sidebar action and modal in French', async () => {
        const { user } =
            await renderApp(ROLES.Owner, 'fr');

        const sidebar = await screen.findByRole(
            'navigation',
            {
                name: 'Outils du propriétaire',
            },
        );

        await user.click(
            within(sidebar).getByRole('button', {
                name: 'Gérer les ressources',
            }),
        );

        expect(
            await screen.findByRole('dialog', {
                name: 'Gérer la disponibilité des ressources',
            }),
        ).toBeInTheDocument();
    });
});