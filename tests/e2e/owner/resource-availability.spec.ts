import {
    test,
    expect,
    hasOwnerLogin,
    ownerDashboardUrl,
} from './ownerDashboardFixtures';

import {
    artistLogin,
    openInApp,
    signIn,
} from '../auth/signIn';

import type { Page } from '@playwright/test';

const manageButtonName =
    /^(Manage resources|Gérer les ressources)$/;

const modalName =
    /^(Manage resource availability|Gérer la disponibilité des ressources)$/;

async function openResourceModal(page: Page) {
    const sidebar = page.locator('.owner-sidebar');

    await sidebar.getByRole('button', {
        name: manageButtonName,
    }).click();

    const dialog = page.getByRole('dialog', {
        name: modalName,
    });

    await expect(dialog).toBeVisible();

    return dialog;
}

async function closeResourceModal(page: Page) {
    const dialog = page.getByRole('dialog', {
        name: modalName,
    });

    await dialog.getByRole('button', {
        name: /^(Close|Fermer)$/,
        exact: true,
    }).last().click();

    await expect(dialog).toHaveCount(0);
}

test.describe('Owner resource availability', () => {
    test.skip(
        !hasOwnerLogin,
        'Auth0 owner test credentials are not set.',
    );

    test.describe.configure({
        mode: 'serial',
        timeout: 90_000,
    });

    test('resource management is accessible from the owner sidebar', async ({
        ownerDashboard,
        page,
    }) => {
        await expect(
            ownerDashboard.sidebar.getByRole('button', {
                name: manageButtonName,
            }),
        ).toBeVisible();

        await expect(
            page.locator('.owner-content')
                .getByRole('button', {
                    name: manageButtonName,
                }),
        ).toHaveCount(0);

        const dialog = await openResourceModal(page);

        await expect(
            dialog.getByRole('switch').first(),
        ).toBeVisible();

        await expect(page)
            .toHaveURL(/\/owner\/dashboard$/);

        await closeResourceModal(page);
    });

    test('owner changes availability independently and the change persists', async ({
        ownerDashboard,
    }) => {
        const page = ownerDashboard.page;

        let dialog = await openResourceModal(page);

        const switches = dialog.getByRole('switch');

        await expect(switches.first()).toBeVisible();

        const count = await switches.count();

        expect(count).toBeGreaterThanOrEqual(2);

        const first = switches.first();

        const resourceName =
            await first.getAttribute('aria-label');

        if (!resourceName) {
            throw new Error(
                'Resource switch has no accessible name.',
            );
        }

        const originalStatus =
            await first.getAttribute('aria-checked');

        const newStatus =
            originalStatus === 'true'
                ? 'false'
                : 'true';

        const otherResources: {
            name: string;
            status: string | null;
        }[] = [];

        for (let index = 1; index < count; index++) {
            const resource = switches.nth(index);

            const name =
                await resource.getAttribute('aria-label');

            if (!name) {
                throw new Error(
                    'Resource switch has no accessible name.',
                );
            }

            otherResources.push({
                name,
                status: await resource.getAttribute(
                    'aria-checked',
                ),
            });
        }

        try {
            const responsePromise =
                page.waitForResponse(response =>
                    /\/api\/v1\/resource\/\d+\/availability$/
                        .test(response.url()) &&
                    response.request().method() === 'PATCH',
                );

            await first.click();

            const response = await responsePromise;

            expect(response.status()).toBe(204);

            await expect(first).toHaveAttribute(
                'aria-checked',
                newStatus,
            );

            for (const other of otherResources) {
                await expect(
                    dialog.getByRole('switch', {
                        name: other.name,
                        exact: true,
                    }),
                ).toHaveAttribute(
                    'aria-checked',
                    other.status!,
                );
            }

            await closeResourceModal(page);

            dialog = await openResourceModal(page);

            await expect(
                dialog.getByRole('switch', {
                    name: resourceName,
                    exact: true,
                }),
            ).toHaveAttribute(
                'aria-checked',
                newStatus,
            );
        } finally {
            if (!(await dialog.isVisible())) {
                dialog = await openResourceModal(page);
            }

            const resource = dialog.getByRole(
                'switch',
                {
                    name: resourceName,
                    exact: true,
                },
            );

            const currentStatus =
                await resource.getAttribute(
                    'aria-checked',
                );

            if (currentStatus !== originalStatus) {
                await expect(resource).toBeEnabled();

                const restoreResponse =
                    page.waitForResponse(response =>
                        /\/api\/v1\/resource\/\d+\/availability$/
                            .test(response.url()) &&
                        response.request().method() === 'PATCH',
                    );

                await resource.click();

                expect(
                    (await restoreResponse).status(),
                ).toBe(204);

                await expect(resource).toHaveAttribute(
                    'aria-checked',
                    originalStatus!,
                );
            }
        }
    });

    test('resource management is localized in French and English', async ({
        ownerDashboard,
        page,
    }) => {
        await page.getByRole('button', {
            name: 'FR',
            exact: true,
        }).click();

        await expect(
            ownerDashboard.sidebar.getByRole('button', {
                name: 'Gérer les ressources',
            }),
        ).toBeVisible();

        await openResourceModal(page);

        await expect(
            page.getByRole('heading', {
                name: 'Gérer la disponibilité des ressources',
            }),
        ).toBeVisible();

        await closeResourceModal(page);

        await page.getByRole('button', {
            name: 'EN',
            exact: true,
        }).click();

        await expect(
            ownerDashboard.sidebar.getByRole('button', {
                name: 'Manage resources',
            }),
        ).toBeVisible();

        await openResourceModal(page);

        await expect(
            page.getByRole('heading', {
                name: 'Manage resource availability',
            }),
        ).toBeVisible();

        await closeResourceModal(page);
    });
});

test.describe('Artist resource availability permissions', () => {
    test.skip(
        !artistLogin.email || !artistLogin.password,
        'Auth0 artist test credentials are not set.',
    );

    test.describe.configure({
        timeout: 90_000,
    });

    test('artist cannot access owner resource management', async ({
        page,
    }) => {
        await signIn(page, artistLogin);

        await openInApp(page, ownerDashboardUrl);

        await expect(
            page.getByRole('heading', {
                name: /^(Accès refusé|Access denied)$/i,
            }),
        ).toBeVisible();

        await expect(
            page.locator('.owner-layout'),
        ).toHaveCount(0);

        await expect(
            page.getByRole('button', {
                name: manageButtonName,
            }),
        ).toHaveCount(0);
    });
});