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

const overviewName =
    /^(Owner Overview|Aperçu du propriétaire)$/;

async function openResourcePage(page: Page) {
    const sidebar = page.locator('.owner-sidebar');

    await sidebar.getByRole('link', {
        name: resourcePageName,
    }).click();

    await expect(page)
        .toHaveURL(/\/owner\/resources$/);

    await expect(
        page.getByRole('heading', {
            level: 1,
            name: resourcePageName,
        }),
    ).toBeVisible();

    const resourcePage = page.locator(
        '.owner-resources',
    );

    await expect(resourcePage).toBeVisible();

    await expect(
        resourcePage.getByRole('switch').first(),
    ).toBeVisible();

    return resourcePage;
}

async function returnToOverview(page: Page) {
    await page.locator('.owner-sidebar')
        .getByRole('link', {
            name: overviewName,
        }).click();

    await expect(page)
        .toHaveURL(/\/owner\/dashboard$/);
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
        const resourceLink =
            ownerDashboard.sidebar.getByRole('link', {
                name: resourcePageName,
            });

        await expect(resourceLink).toBeVisible();

        await expect(resourceLink).toHaveAttribute(
            'href',
            resourcePageUrl,
        );

        await expect(
            page.locator('.owner-content')
                .getByRole('button', {
                    name: resourcePageName,
                }),
        ).toHaveCount(0);

        const resourcePage =
            await openResourcePage(page);

        await expect(
            resourcePage.getByRole('switch').first(),
        ).toBeVisible();

        await expect(resourceLink).toHaveAttribute(
            'aria-current',
            'page',
        );

        await expect(
            page.getByRole('dialog'),
        ).toHaveCount(0);
    });

    test('owner changes availability independently and the change persists', async ({
        ownerDashboard,
    }) => {
        const page = ownerDashboard.page;

        let resourcePage =
            await openResourcePage(page);

        const switches =
            resourcePage.getByRole('switch');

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

        if (
            originalStatus !== 'true' &&
            originalStatus !== 'false'
        ) {
            throw new Error(
                'Resource switch has an invalid availability status.',
            );
        }

        const newStatus =
            originalStatus === 'true'
                ? 'false'
                : 'true';

        const otherResources: {
            name: string;
            status: string;
        }[] = [];

        for (let index = 1; index < count; index++) {
            const resource = switches.nth(index);

            const name =
                await resource.getAttribute('aria-label');

            const status =
                await resource.getAttribute('aria-checked');

            if (
                !name ||
                (status !== 'true' && status !== 'false')
            ) {
                throw new Error(
                    'Resource switch has invalid accessibility attributes.',
                );
            }

            otherResources.push({
                name,
                status,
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
                    resourcePage.getByRole('switch', {
                        name: other.name,
                        exact: true,
                    }),
                ).toHaveAttribute(
                    'aria-checked',
                    other.status,
                );
            }

            await returnToOverview(page);

            resourcePage = await openResourcePage(page);

            await expect(
                resourcePage.getByRole('switch', {
                    name: resourceName,
                    exact: true,
                }),
            ).toHaveAttribute(
                'aria-checked',
                newStatus,
            );
        } finally {
            if (
                !new URL(page.url()).pathname
                    .endsWith(resourcePageUrl)
            ) {
                resourcePage = await openResourcePage(page);
            }

            const refreshButton =
                resourcePage.getByRole('button', {
                    name: /^(Refresh|Actualiser)$/,
                });

            await expect(refreshButton).toBeEnabled();

            const refreshResponse =
                page.waitForResponse(response =>
                    response.url().includes(
                        '/api/v1/reservations/schedule?',
                    ) &&
                    response.request().method() === 'GET',
                );

            await refreshButton.click();

            expect(
                (await refreshResponse).status(),
            ).toBe(200);

            const resource = resourcePage.getByRole(
                'switch',
                {
                    name: resourceName,
                    exact: true,
                },
            );

            await expect(resource).toBeEnabled();

            const currentStatus =
                await resource.getAttribute('aria-checked');

            if (currentStatus !== originalStatus) {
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
                    originalStatus,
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
            ownerDashboard.sidebar.getByRole('link', {
                name: 'Gérer les ressources',
            }),
        ).toBeVisible();

        await openResourcePage(page);

        await expect(
            page.getByRole('heading', {
                level: 1,
                name: 'Gérer les ressources',
            }),
        ).toBeVisible();

        await expect(
            page.getByRole('switch').first(),
        ).toHaveAttribute(
            'aria-label',
            /^Disponibilité de /,
        );

        await page.getByRole('button', {
            name: 'EN',
            exact: true,
        }).click();

        await expect(
            ownerDashboard.sidebar.getByRole('link', {
                name: 'Manage resources',
            }),
        ).toBeVisible();

        await expect(
            page.getByRole('heading', {
                level: 1,
                name: 'Manage resources',
            }),
        ).toBeVisible();

        await expect(
            page.getByRole('switch').first(),
        ).toHaveAttribute(
            'aria-label',
            /^Availability of /,
        );

        await expect(page)
            .toHaveURL(/\/owner\/resources$/);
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

    test('artist cannot directly access the resource management page', async ({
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
            page.locator('.owner-layout'),
        ).toHaveCount(0);

        await expect(
            page.getByRole('link', {
                name: resourcePageName,
            }),
        ).toHaveCount(0);

        await expect(
            page.getByRole('switch'),
        ).toHaveCount(0);
    });
});