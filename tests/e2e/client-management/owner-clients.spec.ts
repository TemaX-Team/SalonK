import { test, expect } from '@playwright/test';

import {
    openInApp,
    ownerLogin,
    clientLogin,
    artistLogin,
    signIn,
} from '../auth/signIn';

import {
    clientsUrl,
    mockClientsApi,
} from './clientFixtures';

test.describe('SLK-45 Owner client management', () => {
    test.skip(
        !ownerLogin.email || !ownerLogin.password,
        'Auth0 owner test credentials are not set.',
    );

    test.describe.configure({
        timeout: 90_000,
    });

    test.beforeEach(async ({ page }) => {
        await mockClientsApi(page);
        await signIn(page, ownerLogin);

        await page.getByRole('button', {
            name: 'Profile menu',
        }).click();

        await page.getByRole('link', {
            name: /gestion des clients|client management/i,
        }).click();

        await expect(page).toHaveURL(/\/owner\/clients$/);
    });

    test('browses, searches and opens a client profile', async ({
                                                                    page,
                                                                }) => {
        const clientList = page.locator('.owner-clients-list');

        await expect(
            clientList.getByRole('button', {
                name: /Charlotte Bouchard/,
            }),
        ).toBeVisible();

        await expect(
            clientList.getByRole('button', {
                name: /Emma Gagnon/,
            }),
        ).toBeVisible();

        await page.getByRole('searchbox').fill('Charlotte');

        await expect(
            clientList.getByRole('button', {
                name: /Emma Gagnon/,
            }),
        ).toHaveCount(0);

        await clientList.getByRole('button', {
            name: /Charlotte Bouchard/,
        }).click();

        await expect(
            page.locator('#client-full-name'),
        ).toHaveValue('Charlotte Bouchard');

        await expect(
            page.locator('#client-email'),
        ).toHaveValue('charlotte@example.com');

        await expect(
            page.locator('#client-phone'),
        ).toHaveValue('5145550104');

        await expect(
            page.locator('#client-notes'),
        ).toHaveValue('Prefers morning appointments.');

        await expect(
            page.locator('.owner-client-history'),
        ).toContainText(/Manucure|Manicure/);
    });

    test('edits and saves client information and notes', async ({
                                                                    page,
                                                                }) => {
        await page.locator('.owner-clients-list')
            .getByRole('button', {
                name: /Charlotte Bouchard/,
            }).click();

        await page.getByRole('button', {
            name: /modifier le profil|edit profile/i,
        }).click();

        await page.locator('#client-full-name')
            .fill('Charlotte Updated');

        await page.locator('#client-email')
            .fill('updated@example.com');

        await page.locator('#client-phone')
            .fill('5145559999');

        await page.locator('#client-notes')
            .fill('Updated private notes.');

        const saveResponse = page.waitForResponse(
            response =>
                response.url().includes('/owner-profile') &&
                response.request().method() === 'PUT' &&
                response.status() === 200,
        );

        await page.getByRole('button', {
            name: /enregistrer les modifications|save changes/i,
        }).click();

        await saveResponse;

        await expect(
            page.locator('.owner-clients-success'),
        ).toBeVisible();

        await expect(
            page.locator('#client-full-name'),
        ).toHaveValue('Charlotte Updated');

        await expect(
            page.locator('#client-full-name'),
        ).toHaveAttribute('readonly', '');

        // Switch to another client, then reopen the updated one.
        await page.locator('.owner-clients-list')
            .getByRole('button', {
                name: /Emma Gagnon/,
            }).click();

        await expect(
            page.locator('#client-full-name'),
        ).toHaveValue('Emma Gagnon');

        await page.locator('.owner-clients-list')
            .getByRole('button', {
                name: /Charlotte Updated/,
            }).click();

        await expect(
            page.locator('#client-email'),
        ).toHaveValue('updated@example.com');

        await expect(
            page.locator('#client-phone'),
        ).toHaveValue('5145559999');

        await expect(
            page.locator('#client-notes'),
        ).toHaveValue('Updated private notes.');
    });

    test('supports French and English translations', async ({
                                                                page,
                                                            }) => {
        await page.locator('.owner-clients-list')
            .getByRole('button', {
                name: /Charlotte Bouchard/,
            }).click();

        await expect(
            page.getByRole('heading', {
                name: 'Gestion des clients',
                exact: true,
            }),
        ).toBeVisible();

        await expect(
            page.locator('.owner-client-history'),
        ).toContainText('Manucure');

        await page.getByRole('button', {
            name: 'EN',
            exact: true,
        }).click();

        await expect(
            page.getByRole('heading', {
                name: 'Client management',
                exact: true,
            }),
        ).toBeVisible();

        await expect(
            page.getByLabel('Full name', {
                exact: true,
            }),
        ).toBeVisible();

        await expect(
            page.locator('.owner-client-history'),
        ).toContainText('Manicure');

        await page.getByRole('button', {
            name: 'FR',
            exact: true,
        }).click();

        await expect(
            page.getByRole('heading', {
                name: 'Gestion des clients',
                exact: true,
            }),
        ).toBeVisible();
    });
});

test.describe('SLK-45 Unauthorized access', () => {
    test('signed-out visitors cannot access client management', async ({
                                                                           page,
                                                                       }) => {
        await page.goto(clientsUrl);

        await expect(
            page.getByRole('heading', {
                name: /accès refusé|access denied/i,
            }),
        ).toBeVisible();

        await expect(
            page.locator('.owner-clients'),
        ).toHaveCount(0);
    });

    test('clients cannot access client management', async ({
                                                               page,
                                                           }) => {
        test.skip(
            !clientLogin.email || !clientLogin.password,
            'Auth0 client credentials are not set.',
        );

        test.setTimeout(90_000);

        await signIn(page, clientLogin);
        await openInApp(page, clientsUrl);

        await expect(
            page.getByRole('heading', {
                name: /accès refusé|access denied/i,
            }),
        ).toBeVisible();

        await expect(
            page.locator('.owner-clients'),
        ).toHaveCount(0);
    });

    test('artists cannot access client management', async ({
                                                               page,
                                                           }) => {
        test.skip(
            !artistLogin.email || !artistLogin.password,
            'Auth0 artist credentials are not set.',
        );

        test.setTimeout(90_000);

        await signIn(page, artistLogin);
        await openInApp(page, clientsUrl);

        await expect(
            page.getByRole('heading', {
                name: /accès refusé|access denied/i,
            }),
        ).toBeVisible();

        await expect(
            page.locator('.owner-clients'),
        ).toHaveCount(0);
    });
});