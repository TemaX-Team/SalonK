
import {
    test,
    expect,
    devices,
} from '@playwright/test';

import {
    hasOwnerLogin,
    OwnerDashboard,
} from './ownerDashboardFixtures';

import {
    ownerLogin,
    artistLogin,
    openInApp,
} from '../auth/signIn';

import { signInOnMobile } from '../auth/mobileNav';

import type { Page } from '@playwright/test';

test.use({
    ...devices['iPhone 13'],
    defaultBrowserType: 'chromium',
});

const addResourceName =
    /^(Add resource|Ajouter une ressource)$/i;

const submitName =
    /^(Add resource|Ajouter la ressource)$/i;

const cancelName =
    /^(Cancel|Annuler)$/i;

async function openResourcePage(page: Page) {
    await signInOnMobile(page, ownerLogin);

    const dashboard = new OwnerDashboard(page);

    await dashboard.open();

    await dashboard.sidebarToggle.click();

    await dashboard.sidebar.getByRole('link', {
        name: /^(Manage resources|Gérer les ressources)$/,
    }).click();

    await expect(page)
        .toHaveURL(/\/owner\/resources$/);

    await expect(dashboard.sidebar).toBeHidden();

    await expect(
        page.getByRole('button', {
            name: addResourceName,
        }),
    ).toBeVisible();
}

test.describe('Resource creation on mobile', () => {
    test.skip(
        !hasOwnerLogin,
        'Auth0 owner test credentials are not set.',
    );

    test.describe.configure({
        timeout: 90_000,
    });

    test('add resource modal fits the mobile viewport', async ({
        page,
    }) => {
        await openResourcePage(page);

        await page.getByRole('button', {
            name: addResourceName,
        }).click();

        const dialog = page.getByRole('dialog');

        await expect(dialog).toBeVisible();

        const viewport = page.viewportSize();
        const bounds = await dialog.boundingBox();

        expect(viewport).not.toBeNull();
        expect(bounds).not.toBeNull();

        expect(bounds!.x)
            .toBeGreaterThanOrEqual(0);

        expect(bounds!.x + bounds!.width)
            .toBeLessThanOrEqual(viewport!.width + 1);

        expect(bounds!.y)
            .toBeGreaterThanOrEqual(0);

        expect(bounds!.y + bounds!.height)
            .toBeLessThanOrEqual(viewport!.height + 1);

        const submitButton = dialog.getByRole(
            'button',
            {
                name: submitName,
            },
        );

        const cancelButton = dialog.getByRole(
            'button',
            {
                name: cancelName,
            },
        );

        await expect(submitButton).toBeVisible();
        await expect(cancelButton).toBeVisible();

        for (const button of [
            submitButton,
            cancelButton,
        ]) {
            const buttonBounds =
                await button.boundingBox();

            expect(buttonBounds).not.toBeNull();

            expect(buttonBounds!.height)
                .toBeGreaterThanOrEqual(44);
        }

        const hasHorizontalOverflow =
            await page.evaluate(() =>
                document.documentElement.scrollWidth >
                window.innerWidth + 1,
            );

        expect(hasHorizontalOverflow).toBe(false);

        await cancelButton.click();

        await expect(dialog).toHaveCount(0);
    });

    test('owner can select and create a resource on mobile', async ({
        page,
    }) => {
        await openResourcePage(page);

        const initialCount =
            await page.getByRole('switch').count();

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
                    resourceType: 1,
                });

                created = true;

                await route.fulfill({
                    status: 201,
                    json: {
                        resourceId: newId,
                        resourceType: 1,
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
                            resourceType: 1,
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

        const bed = dialog.getByRole('radio', {
            name: /^(Bed|Lit)$/,
        });

        await bed.check();

        await expect(bed).toBeChecked();

        await dialog.getByRole('button', {
            name: submitName,
        }).click();

        await expect(dialog).toHaveCount(0);

        await expect(
            page.getByRole('switch', {
                name: new RegExp(
                    `(?:Bed|Lit) #${newId}$`,
                ),
            }),
        ).toHaveAttribute(
            'aria-checked',
            'true',
        );

        await expect(
            page.getByRole('switch'),
        ).toHaveCount(initialCount + 1);

        expect(creationCalls).toBe(1);
    });

    test('owner can cancel creation on mobile', async ({
        page,
    }) => {
        await openResourcePage(page);

        let creationCalls = 0;

        await page.route(
            /\/api\/v1\/resource$/,
            async route => {
                if (
                    route.request().method() === 'POST'
                ) {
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

        const initialCount =
            await page.getByRole('switch').count();

        await page.getByRole('button', {
            name: addResourceName,
        }).click();

        const dialog = page.getByRole('dialog');

        await dialog.getByRole('radio', {
            name: /^(Bed|Lit)$/,
        }).check();

        await dialog.getByRole('button', {
            name: cancelName,
        }).click();

        await expect(dialog).toHaveCount(0);

        await expect(
            page.getByRole('switch'),
        ).toHaveCount(initialCount);

        expect(creationCalls).toBe(0);
    });

    test('creation errors remain accessible on mobile', async ({
        page,
    }) => {
        await openResourcePage(page);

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

        await expect(
            dialog.getByRole('button', {
                name: cancelName,
            }),
        ).toBeEnabled();

        await dialog.getByRole('button', {
            name: cancelName,
        }).click();

        await expect(dialog).toHaveCount(0);
    });
});

test.describe('Mobile resource creation permissions', () => {
    test.skip(
        !artistLogin.email || !artistLogin.password,
        'Auth0 artist test credentials are not set.',
    );

    test.describe.configure({
        timeout: 90_000,
    });

    test('artist cannot access resource creation on mobile', async ({
        page,
    }) => {
        await signInOnMobile(page, artistLogin);

        await openInApp(
            page,
            '/owner/resources',
        );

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
    });
});
