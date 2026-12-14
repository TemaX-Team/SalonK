import {
    test,
    expect,
    devices,
} from '@playwright/test';

import { ownerLogin } from '../auth/signIn';

import {
    signInOnMobile,
    openProfileLinkOnMobile,
} from '../auth/mobileNav';

import { mockClientsApi } from './clientFixtures';

test.use({
    ...devices['iPhone 13'],
    defaultBrowserType: 'chromium',
});

test.describe('SLK-45 Client management on mobile', () => {
    test.skip(
        !ownerLogin.email || !ownerLogin.password,
        'Auth0 owner test credentials are not set.',
    );

    test.describe.configure({
        timeout: 90_000,
    });

    test.beforeEach(async ({ page }) => {
        await mockClientsApi(page);

        await signInOnMobile(page, ownerLogin);

        await openProfileLinkOnMobile(
            page,
            'Gestion des clients',
        );

        await expect(page).toHaveURL(/\/owner\/clients$/);
    });

    test('opens, edits and saves a client profile on mobile', async ({
                                                                         page,
                                                                     }) => {
        await expect(
            page.getByRole('dialog'),
        ).toHaveCount(0);

        await page.locator('.owner-clients-list')
            .getByRole('button', {
                name: /Charlotte Bouchard/,
            }).click();

        const dialog = page.getByRole('dialog');

        await expect(dialog).toBeVisible();

        await expect(
            dialog.locator('#client-full-name'),
        ).toHaveValue('Charlotte Bouchard');

        await dialog.getByRole('button', {
            name: /modifier le profil|edit profile/i,
        }).click();

        await dialog.locator('#client-notes')
            .fill('Updated on mobile.');

        await dialog.getByRole('button', {
            name: /enregistrer les modifications|save changes/i,
        }).click();

        await expect(
            dialog.locator('.owner-clients-success'),
        ).toBeVisible();

        await expect(
            dialog.locator('#client-notes'),
        ).toHaveValue('Updated on mobile.');

        await dialog.getByRole('button', {
            name: /retour aux clients|back to clients/i,
        }).click();

        await expect(dialog).toHaveCount(0);

        await page.locator('.owner-clients-list')
            .getByRole('button', {
                name: /Charlotte Bouchard/,
            }).click();

        await expect(
            page.getByRole('dialog').locator('#client-notes'),
        ).toHaveValue('Updated on mobile.');
    });

    test('preserves search results when returning from a profile', async ({
                                                                              page,
                                                                          }) => {
        const search = page.getByRole('searchbox');

        const clientList = page.locator('.owner-clients-list');

        await expect(
            clientList.getByRole('button', {
                name: /Emma Gagnon/,
            }),
        ).toBeVisible();

        await search.fill('Charlotte');

        await expect(
            clientList.getByRole('button', {
                name: /Emma Gagnon/,
            }),
        ).toHaveCount(0);

        await clientList.getByRole('button', {
            name: /Charlotte Bouchard/,
        }).click();

        const dialog = page.getByRole('dialog');

        await expect(dialog).toBeVisible();

        await dialog.getByRole('button', {
            name: /retour aux clients|back to clients/i,
        }).click();

        await expect(dialog).toHaveCount(0);

        await expect(search).toHaveValue('Charlotte');

        await expect(
            clientList.getByRole('button', {
                name: /Charlotte Bouchard/,
            }),
        ).toBeVisible();

        await expect(
            clientList.getByRole('button', {
                name: /Emma Gagnon/,
            }),
        ).toHaveCount(0);
    });
});