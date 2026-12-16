
import {
    test,
    expect,
    hasOwnerLogin,
} from './ownerDashboardFixtures';

import {
    artistLogin,
    openInApp,
    signIn,
} from '../auth/signIn';

import type { Page } from '@playwright/test';

const resourcePageUrl = '/owner/resources';

const resourcePageName =
    /^(Manage resources|Gérer les ressources)$/;

const addResourceName =
    /^(Add resource|Ajouter une ressource)$/i;

const submitName =
    /^(Add resource|Ajouter la ressource)$/i;

const cancelName =
    /^(Cancel|Annuler)$/i;

async function openResourcePage(page: Page) {
    await page.locator('.owner-sidebar')
        .getByRole('link', {
            name: resourcePageName,
        }).click();

    await expect(page)
        .toHaveURL(/\/owner\/resources$/);

    await expect(
        page.getByRole('button', {
            name: addResourceName,
        }),
    ).toBeVisible();
}

test.describe('Owner resource creation', () => {
    test.skip(
        !hasOwnerLogin,
        'Auth0 owner test credentials are not set.',
    );

    test.describe.configure({
        timeout: 90_000,
    });

    test('owner can open and cancel the add resource modal', async ({
        ownerDashboard,
    }) => {
        const page = ownerDashboard.page;

        await openResourcePage(page);

        let creationCalls = 0;

        await page.route(
            /\/api\/v1\/resource$/,
            async route => {
                if (route.request().method() === 'POST') {
                    creationCalls++;
                    await route.fulfill({
                        status: 500,
                        json: {},
                    });
                    return;
                }

                await route.continue();
            },
        );

        await page.getByRole('button', {
            name: addResourceName,
        }).click();

        const dialog = page.getByRole('dialog');

        await expect(dialog).toBeVisible();

        await expect(
            dialog.getByRole('radio', {
                name: /^(Chair|Chaise)$/,
            }),
        ).toBeChecked();

        await expect(
            dialog.getByRole('radio', {
                name: /^(Bed|Lit)$/,
            }),
        ).toBeVisible();

        await dialog.getByRole('button', {
            name: cancelName,
        }).click();

        await expect(dialog).toHaveCount(0);

        expect(creationCalls).toBe(0);
    });

    for (const resourceType of [
        {
            name: /^(Chair|Chaise)$/,
            value: 0,
            label: '(?:Chair|Chaise)',
        },
        {
            name: /^(Bed|Lit)$/,
            value: 1,
            label: '(?:Bed|Lit)',
        },
    ]) {
        test(`owner can create resource type ${resourceType.value}`, async ({
            ownerDashboard,
        }) => {
            const page = ownerDashboard.page;

            await openResourcePage(page);

            const switches = page.getByRole('switch');
            const initialCount = await switches.count();

            const originalResources = await switches.evaluateAll(
                elements => elements.map(element => ({
                    name: element.getAttribute('aria-label'),
                    status: element.getAttribute('aria-checked'),
                })),
            );

            let created = false;
            let creationCalls = 0;
            const newId = 987654;

            await page.route(
                /\/api\/v1\/resource$/,
                async route => {
                    if (
                        route.request().method() !== 'POST'
                    ) {
                        await route.continue();
                        return;
                    }

                    creationCalls++;

                    expect(
                        route.request().postDataJSON(),
                    ).toEqual({
                        resourceType: resourceType.value,
                    });

                    created = true;

                    await route.fulfill({
                        status: 201,
                        json: {
                            resourceId: newId,
                            resourceType: resourceType.value,
                            availabilityStatus: 0,
                        },
                    });
                },
            );

            await page.route(
                /\/api\/v1\/reservations\/schedule\?/,
                async route => {
                    const response = await route.fetch();

                    if (!created || !response.ok()) {
                        await route.fulfill({ response });
                        return;
                    }

                    const resources = await response.json();

                    await route.fulfill({
                        response,
                        json: [
                            ...resources,
                            {
                                resourceId: newId,
                                resourceType: resourceType.value,
                                availabilityStatus: 0,
                                occupancies: [],
                            },
                        ],
                    });
                },
            );

            await page.getByRole('button', {
                name: addResourceName,
            }).click();

            const dialog = page.getByRole('dialog');

            await dialog.getByRole('radio', {
                name: resourceType.name,
            }).check();

            await dialog.getByRole('button', {
                name: submitName,
            }).click();

            await expect(dialog).toHaveCount(0);

            await expect(
                page.getByRole('switch', {
                    name: new RegExp(
                        `${resourceType.label} #${newId}$`,
                    ),
                }),
            ).toHaveAttribute(
                'aria-checked',
                'true',
            );

            await expect(switches)
                .toHaveCount(initialCount + 1);

            for (const resource of originalResources) {
                expect(resource.name).not.toBeNull();
                expect(resource.status).not.toBeNull();

                await expect(
                    page.getByRole('switch', {
                        name: resource.name!,
                        exact: true,
                    }),
                ).toHaveAttribute(
                    'aria-checked',
                    resource.status!,
                );
            }

            expect(creationCalls).toBe(1);
        });
    }

    test('displays an error when resource creation fails', async ({
        ownerDashboard,
    }) => {
        const page = ownerDashboard.page;

        await openResourcePage(page);

        const initialCount =
            await page.getByRole('switch').count();

        await page.route(
            /\/api\/v1\/resource$/,
            async route => {
                if (
                    route.request().method() !== 'POST'
                ) {
                    await route.continue();
                    return;
                }

                await route.fulfill({
                    status: 500,
                    json: {
                        code: 'RESOURCE_CREATION_FAILED',
                    },
                });
            },
        );

        await page.getByRole('button', {
            name: addResourceName,
        }).click();

        const dialog = page.getByRole('dialog');

        await dialog.getByRole('button', {
            name: submitName,
        }).click();

        await expect(
            dialog.getByRole('alert'),
        ).toBeVisible();

        await expect(dialog).toBeVisible();

        await expect(
            dialog.getByRole('button', {
                name: submitName,
            }),
        ).toBeEnabled();

        await dialog.getByRole('button', {
            name: cancelName,
        }).click();

        await expect(dialog).toHaveCount(0);

        await expect(
            page.getByRole('switch'),
        ).toHaveCount(initialCount);
    });

    test('add resource modal supports French and English', async ({
        ownerDashboard,
    }) => {
        const page = ownerDashboard.page;

        await openResourcePage(page);

        await page.getByRole('button', {
            name: 'FR',
            exact: true,
        }).click();

        await page.getByRole('button', {
            name: 'Ajouter une ressource',
        }).click();

        let dialog = page.getByRole('dialog');

        await expect(
            dialog.getByRole('heading', {
                name: 'Ajouter une ressource',
            }),
        ).toBeVisible();

        await expect(
            dialog.getByRole('radio', {
                name: 'Chaise',
            }),
        ).toBeVisible();

        await expect(
            dialog.getByRole('radio', {
                name: 'Lit',
            }),
        ).toBeVisible();

        await expect(
            dialog.getByText(
                'La nouvelle ressource sera disponible par défaut.',
            ),
        ).toBeVisible();

        await expect(
            dialog.getByRole('button', {
                name: 'Ajouter la ressource',
            }),
        ).toBeVisible();

        await dialog.getByRole('button', {
            name: 'Annuler',
        }).click();

        await page.getByRole('button', {
            name: 'EN',
            exact: true,
        }).click();

        await page.getByRole('button', {
            name: 'Add resource',
        }).click();

        dialog = page.getByRole('dialog');

        await expect(
            dialog.getByRole('heading', {
                name: 'Add resource',
            }),
        ).toBeVisible();

        await expect(
            dialog.getByRole('radio', {
                name: 'Chair',
            }),
        ).toBeVisible();

        await expect(
            dialog.getByRole('radio', {
                name: 'Bed',
            }),
        ).toBeVisible();

        await expect(
            dialog.getByText(
                'The new resource will be available by default.',
            ),
        ).toBeVisible();

        await dialog.getByRole('button', {
            name: 'Cancel',
        }).click();

        await expect(dialog).toHaveCount(0);
    });
});

test.describe('Artist resource creation permissions', () => {
    test.skip(
        !artistLogin.email || !artistLogin.password,
        'Auth0 artist test credentials are not set.',
    );

    test.describe.configure({
        timeout: 90_000,
    });

    test('artist cannot access resource creation', async ({
        page,
    }) => {
        await signIn(page, artistLogin);

        await openInApp(page, resourcePageUrl);

        await expect(
            page.getByRole('heading', {
                name: /^(Accès refusé|Access denied)$/i,
            }),
        ).toBeVisible();

        await expect(
            page.getByRole('button', {
                name: addResourceName,
            }),
        ).toHaveCount(0);

        await expect(
            page.getByRole('dialog'),
        ).toHaveCount(0);

        await expect(
            page.locator('.owner-resources'),
        ).toHaveCount(0);
    });
});
