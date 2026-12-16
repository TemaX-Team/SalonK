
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
    createResource,
} from '@/pages/artist-resource-rental/reservation/helpers/resourceScheduleApi';

import type { ResourceSchedule } from
    '@/pages/artist-resource-rental/reservation/helpers/resourceScheduleTypes';

vi.mock(
    '@/pages/artist-resource-rental/reservation/helpers/resourceScheduleApi',
    () => ({
        getResourceSchedule: vi.fn(),
        updateResourceAvailability: vi.fn(),
        createResource: vi.fn(),
    }),
);

const mockedSchedule = vi.mocked(getResourceSchedule);
const mockedUpdate = vi.mocked(updateResourceAvailability);
const mockedCreate = vi.mocked(createResource);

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
    const originalShowModal =
        Object.getOwnPropertyDescriptor(
            HTMLDialogElement.prototype,
            'showModal',
        );

    const originalClose =
        Object.getOwnPropertyDescriptor(
            HTMLDialogElement.prototype,
            'close',
        );

    beforeEach(() => {
        vi.resetAllMocks();

        Object.defineProperty(
            HTMLDialogElement.prototype,
            'showModal',
            {
                configurable: true,
                writable: true,
                value: function (
                    this: HTMLDialogElement,
                ) {
                    this.setAttribute('open', '');
                },
            },
        );

        Object.defineProperty(
            HTMLDialogElement.prototype,
            'close',
            {
                configurable: true,
                writable: true,
                value: function (
                    this: HTMLDialogElement,
                ) {
                    this.removeAttribute('open');
                },
            },
        );

        mockedSchedule.mockResolvedValue(
            initialResources.map(resource => ({
                ...resource,
                occupancies: [...resource.occupancies],
            })),
        );

        mockedUpdate.mockResolvedValue(undefined);
        mockedCreate.mockResolvedValue(undefined);
    });

    afterEach(() => {
        cleanup();
        vi.restoreAllMocks();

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
    });

    // =========================================
    // Existing resource availability tests
    // =========================================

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
                screen.getByRole('button', {
                    name: 'Add resource',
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

    // =========================================
    // New resource creation tests
    // =========================================

    it('opens the add resource modal', async () => {
        const { user } = await renderPage();

        await user.click(
            await screen.findByRole('button', {
                name: 'Add resource',
            }),
        );

        const dialog = screen.getByRole('dialog', {
            name: 'Add resource',
        });

        expect(dialog).toBeInTheDocument();

        expect(
            within(dialog).getByRole('radio', {
                name: 'Chair',
            }),
        ).toBeChecked();

        expect(
            within(dialog).getByRole('radio', {
                name: 'Bed',
            }),
        ).not.toBeChecked();

        expect(
            within(dialog).getByText(
                'The new resource will be available by default.',
            ),
        ).toBeInTheDocument();
    });

    it('creates a chair and refreshes the resources', async () => {
        const { user } = await renderPage();

        await user.click(
            await screen.findByRole('button', {
                name: 'Add resource',
            }),
        );

        const dialog = screen.getByRole('dialog');

        mockedSchedule.mockResolvedValueOnce([
            ...initialResources,
            {
                resourceId: 4,
                resourceType: 'Chair',
                availabilityStatus: 'Available',
                occupancies: [],
            },
        ]);

        await user.click(
            within(dialog).getByRole('button', {
                name: 'Add resource',
            }),
        );

        expect(mockedCreate).toHaveBeenCalledOnce();

        expect(mockedCreate).toHaveBeenCalledWith(
            'Chair',
        );

        expect(
            await screen.findByRole('switch', {
                name: 'Availability of Chair #4',
            }),
        ).toHaveAttribute('aria-checked', 'true');

        expect(
            screen.queryByRole('dialog'),
        ).not.toBeInTheDocument();

        expect(mockedSchedule).toHaveBeenCalledTimes(2);

        expect(screen.getAllByRole('switch'))
            .toHaveLength(4);
    });

    it('creates a bed when Bed is selected', async () => {
        const { user } = await renderPage();

        await user.click(
            await screen.findByRole('button', {
                name: 'Add resource',
            }),
        );

        const dialog = screen.getByRole('dialog');

        await user.click(
            within(dialog).getByRole('radio', {
                name: 'Bed',
            }),
        );

        mockedSchedule.mockResolvedValueOnce([
            ...initialResources,
            {
                resourceId: 4,
                resourceType: 'Bed',
                availabilityStatus: 'Available',
                occupancies: [],
            },
        ]);

        await user.click(
            within(dialog).getByRole('button', {
                name: 'Add resource',
            }),
        );

        expect(mockedCreate).toHaveBeenCalledWith(
            'Bed',
        );

        expect(
            await screen.findByRole('switch', {
                name: 'Availability of Bed #4',
            }),
        ).toHaveAttribute('aria-checked', 'true');
    });

    it('cancels creation without changing resources', async () => {
        const { user } = await renderPage();

        await user.click(
            await screen.findByRole('button', {
                name: 'Add resource',
            }),
        );

        await user.click(
            within(screen.getByRole('dialog'))
                .getByRole('button', {
                    name: 'Cancel',
                }),
        );

        expect(
            screen.queryByRole('dialog'),
        ).not.toBeInTheDocument();

        expect(mockedCreate).not.toHaveBeenCalled();

        expect(mockedSchedule).toHaveBeenCalledOnce();

        expect(screen.getAllByRole('switch'))
            .toHaveLength(3);
    });

    it('closes the modal using the close button', async () => {
        const { user } = await renderPage();

        await user.click(
            await screen.findByRole('button', {
                name: 'Add resource',
            }),
        );

        await user.click(
            within(screen.getByRole('dialog'))
                .getByRole('button', {
                    name: 'Close',
                }),
        );

        expect(
            screen.queryByRole('dialog'),
        ).not.toBeInTheDocument();

        expect(mockedCreate).not.toHaveBeenCalled();
    });

    it('displays an error when creation fails', async () => {
        mockedCreate.mockRejectedValueOnce(
            new Error('Network failure'),
        );

        const { user } = await renderPage();

        await user.click(
            await screen.findByRole('button', {
                name: 'Add resource',
            }),
        );

        const dialog = screen.getByRole('dialog');

        await user.click(
            within(dialog).getByRole('button', {
                name: 'Add resource',
            }),
        );

        expect(
            await within(dialog).findByRole('alert'),
        ).toHaveTextContent(
            'Unable to add the resource. Please try again.',
        );

        expect(dialog).toBeInTheDocument();

        expect(
            within(dialog).getByRole('button', {
                name: 'Add resource',
            }),
        ).toBeEnabled();

        expect(mockedSchedule).toHaveBeenCalledOnce();
    });

    it('allows retrying after resource creation fails', async () => {
        mockedCreate.mockRejectedValueOnce(
            new Error('Network failure'),
        );

        const { user } = await renderPage();

        await user.click(
            await screen.findByRole('button', {
                name: 'Add resource',
            }),
        );

        const dialog = screen.getByRole('dialog');

        const submitButton = within(dialog).getByRole(
            'button',
            {
                name: 'Add resource',
            },
        );

        await user.click(submitButton);

        await within(dialog).findByRole('alert');

        await user.click(submitButton);

        await waitFor(() => {
            expect(
                screen.queryByRole('dialog'),
            ).not.toBeInTheDocument();

            expect(mockedSchedule)
                .toHaveBeenCalledTimes(2);
        });

        expect(mockedCreate).toHaveBeenCalledTimes(2);
    });

    it('prevents duplicate submissions while creating', async () => {
        let finishCreation!: () => void;

        const pending = new Promise<void>(resolve => {
            finishCreation = resolve;
        });

        mockedCreate.mockReturnValueOnce(pending);

        const { user } = await renderPage();

        await user.click(
            await screen.findByRole('button', {
                name: 'Add resource',
            }),
        );

        const dialog = screen.getByRole('dialog');

        await user.click(
            within(dialog).getByRole('button', {
                name: 'Add resource',
            }),
        );

        try {
            const savingButton = within(dialog).getByRole(
                'button',
                {
                    name: 'Adding resource...',
                },
            );

            expect(savingButton).toBeDisabled();

            expect(
                within(dialog).getByRole('button', {
                    name: 'Cancel',
                }),
            ).toBeDisabled();

            expect(
                within(dialog).getByRole('button', {
                    name: 'Close',
                }),
            ).toBeDisabled();

            expect(
                within(dialog).getByRole('radio', {
                    name: 'Bed',
                }),
            ).toBeDisabled();

            expect(
                within(dialog).getByRole('radio', {
                    name: 'Chair',
                }),
            ).toBeDisabled();

            await user.click(savingButton);

            expect(mockedCreate).toHaveBeenCalledOnce();
        } finally {
            finishCreation();
        }

        await waitFor(() => {
            expect(
                screen.queryByRole('dialog'),
            ).not.toBeInTheDocument();
        });
    });

    it('preserves existing resource availability after creation', async () => {
        const { user } = await renderPage();

        await user.click(
            await screen.findByRole('button', {
                name: 'Add resource',
            }),
        );

        mockedSchedule.mockResolvedValueOnce([
            ...initialResources,
            {
                resourceId: 4,
                resourceType: 'Chair',
                availabilityStatus: 'Available',
                occupancies: [],
            },
        ]);

        await user.click(
            within(screen.getByRole('dialog'))
                .getByRole('button', {
                    name: 'Add resource',
                }),
        );

        await screen.findByRole('switch', {
            name: 'Availability of Chair #4',
        });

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

        expect(mockedUpdate).not.toHaveBeenCalled();
    });

    it('allows adding a resource when the list is empty', async () => {
        mockedSchedule.mockResolvedValueOnce([]);

        const { user } = await renderPage();

        await screen.findByText('No resources found.');

        await user.click(
            screen.getByRole('button', {
                name: 'Add resource',
            }),
        );

        mockedSchedule.mockResolvedValueOnce([
            {
                resourceId: 1,
                resourceType: 'Chair',
                availabilityStatus: 'Available',
                occupancies: [],
            },
        ]);

        await user.click(
            within(screen.getByRole('dialog'))
                .getByRole('button', {
                    name: 'Add resource',
                }),
        );

        expect(
            await screen.findByRole('switch', {
                name: 'Availability of Chair #1',
            }),
        ).toHaveAttribute('aria-checked', 'true');

        expect(
            screen.queryByText('No resources found.'),
        ).not.toBeInTheDocument();
    });

    it('localizes the add resource modal in French', async () => {
        const { user } = await renderPage('fr');

        await user.click(
            await screen.findByRole('button', {
                name: 'Ajouter une ressource',
            }),
        );

        const dialog = screen.getByRole('dialog', {
            name: 'Ajouter une ressource',
        });

        expect(
            within(dialog).getByText(
                'Ajoutez une nouvelle ressource que les artistes pourront réserver.',
            ),
        ).toBeInTheDocument();

        expect(
            within(dialog).getByText('Type de ressource'),
        ).toBeInTheDocument();

        expect(
            within(dialog).getByRole('radio', {
                name: 'Chaise',
            }),
        ).toBeChecked();

        expect(
            within(dialog).getByRole('radio', {
                name: 'Lit',
            }),
        ).toBeInTheDocument();

        expect(
            within(dialog).getByText(
                'La nouvelle ressource sera disponible par défaut.',
            ),
        ).toBeInTheDocument();

        expect(
            within(dialog).getByRole('button', {
                name: 'Annuler',
            }),
        ).toBeInTheDocument();

        expect(
            within(dialog).getByRole('button', {
                name: 'Ajouter la ressource',
            }),
        ).toBeInTheDocument();

        expect(
            within(dialog).getByRole('button', {
                name: 'Fermer',
            }),
        ).toBeInTheDocument();
    });
});
