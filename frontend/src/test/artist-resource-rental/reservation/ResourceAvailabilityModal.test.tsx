import { useState } from 'react';

import {
    cleanup,
    render,
    screen,
    waitFor,
    within,
} from '@testing-library/react';

import userEvent from '@testing-library/user-event';

import {
    afterEach,
    beforeEach,
    describe,
    expect,
    it,
    vi,
} from 'vitest';

import { I18nextProvider } from 'react-i18next';

import { createTestI18n } from
    '@/test/i18nTestInstance';

import ResourceAvailabilityModal from
    '@/pages/artist-resource-rental/reservation/modals/ResourceAvailabilityModal';

import { updateResourceAvailability } from
    '@/pages/artist-resource-rental/reservation/helpers/resourceScheduleApi';

import type {
    ResourceSchedule,
    ResourceAvailabilityStatus,
} from '@/pages/artist-resource-rental/reservation/helpers/resourceScheduleTypes';

vi.mock(
    '@/pages/artist-resource-rental/reservation/helpers/resourceScheduleApi',
    () => ({
        updateResourceAvailability: vi.fn(),
    }),
);

const mockedUpdate = vi.mocked(
    updateResourceAvailability,
);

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

const originalShowModal = Object.getOwnPropertyDescriptor(
    HTMLDialogElement.prototype,
    'showModal',
);

const originalClose = Object.getOwnPropertyDescriptor(
    HTMLDialogElement.prototype,
    'close',
);

interface TestHarnessProps {
    resources: ResourceSchedule[];
    onClose: () => void;
    onUpdated: (
        resourceId: number,
        status: ResourceAvailabilityStatus,
    ) => void;
}

function TestHarness({
    resources: initial,
    onClose,
    onUpdated,
}: TestHarnessProps) {
    const [resources, setResources] =
        useState(initial);

    return (
        <ResourceAvailabilityModal
            resources={resources}
            onClose={onClose}
            onUpdated={(resourceId, status) => {
                onUpdated(resourceId, status);

                setResources(previous =>
                    previous.map(resource =>
                        resource.resourceId === resourceId
                            ? {
                                ...resource,
                                availabilityStatus: status,
                            }
                            : resource,
                    ),
                );
            }}
        />
    );
}

async function renderModal(
    language = 'en',
    resources = initialResources,
) {
    const i18n = await createTestI18n(language);

    const onClose = vi.fn();
    const onUpdated = vi.fn();

    const result = render(
        <I18nextProvider i18n={i18n}>
            <TestHarness
                resources={resources}
                onClose={onClose}
                onUpdated={onUpdated}
            />
        </I18nextProvider>,
    );

    return {
        ...result,
        onClose,
        onUpdated,
        user: userEvent.setup(),
    };
}

describe('ResourceAvailabilityModal', () => {
    beforeEach(() => {
        vi.resetAllMocks();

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

    it('displays all resources and their availability', async () => {
        await renderModal();

        expect(
            screen.getByRole('dialog', {
                name: 'Manage resource availability',
            }),
        ).toBeInTheDocument();

        expect(
            screen.getAllByRole('switch'),
        ).toHaveLength(3);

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
        const { user, onUpdated } =
            await renderModal();

        const resourceSwitch = screen.getByRole(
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

            expect(onUpdated).toHaveBeenCalledWith(
                1,
                'Unavailable',
            );

            expect(resourceSwitch).toHaveAttribute(
                'aria-checked',
                'false',
            );
        });

        expect(resourceSwitch).not.toHaveClass(
            'is-available',
        );
    });

    it('marks an unavailable resource as available', async () => {
        const { user, onUpdated } =
            await renderModal();

        const resourceSwitch = screen.getByRole(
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

            expect(onUpdated).toHaveBeenCalledWith(
                2,
                'Available',
            );

            expect(resourceSwitch).toHaveAttribute(
                'aria-checked',
                'true',
            );
        });

        expect(resourceSwitch).toHaveClass(
            'is-available',
        );
    });

    it('does not change other resources', async () => {
        const { user } = await renderModal();

        await user.click(
            screen.getByRole('switch', {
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

        const { user, onUpdated } =
            await renderModal();

        const resourceSwitch = screen.getByRole(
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

        expect(onUpdated).not.toHaveBeenCalled();
    });

    it('prevents multiple updates while a request is pending', async () => {
        let finishUpdate!: () => void;

        const pending = new Promise<void>(resolve => {
            finishUpdate = resolve;
        });

        mockedUpdate.mockReturnValueOnce(pending);

        const { user } = await renderModal();

        await user.click(
            screen.getByRole('switch', {
                name: 'Availability of Bed #1',
            }),
        );

        try {
            for (const resourceSwitch of
                screen.getAllByRole('switch')) {
                expect(resourceSwitch).toBeDisabled();
            }

            expect(
                screen.getByText('Saving...'),
            ).toBeInTheDocument();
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
        await renderModal('fr');

        const dialog = screen.getByRole('dialog', {
            name: 'Gérer la disponibilité des ressources',
        });

        expect(dialog).toBeInTheDocument();

        expect(
            within(dialog).getByText('Lit #1'),
        ).toBeInTheDocument();

        expect(
            within(dialog).getByText('Chaise #2'),
        ).toBeInTheDocument();

        expect(
            within(dialog).getAllByText('Disponible').length,
        ).toBeGreaterThan(0);

        expect(
            within(dialog).getAllByText('Indisponible').length,
        ).toBeGreaterThan(0);

        expect(
            within(dialog).getByRole('switch', {
                name: 'Disponibilité de Lit #1',
            }),
        ).toBeInTheDocument();
    });

    it('displays an empty state when there are no resources', async () => {
        await renderModal('en', []);

        expect(
            screen.getByText('No resources found.'),
        ).toBeInTheDocument();

        expect(
            screen.queryByRole('switch'),
        ).not.toBeInTheDocument();
    });

    it('allows the owner to close the modal', async () => {
        const { user, onClose } = await renderModal();

        const dialog = screen.getByRole('dialog');

        const closeButtons = within(dialog)
            .getAllByRole('button', {
                name: /^Close$/,
            });

        await user.click(
            closeButtons[closeButtons.length - 1],
        );

        expect(onClose).toHaveBeenCalledOnce();
        expect(mockedUpdate).not.toHaveBeenCalled();
    });

    it('shows the active styling without a sliding circle', async () => {
        await renderModal();

        const available = screen.getByRole('switch', {
            name: 'Availability of Bed #1',
        });

        const unavailable = screen.getByRole('switch', {
            name: 'Availability of Chair #2',
        });

        expect(available).toHaveClass('is-available');
        expect(unavailable).not.toHaveClass('is-available');

        expect(available.childElementCount).toBe(0);
        expect(unavailable.childElementCount).toBe(0);
    });
});