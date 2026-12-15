import { test, expect, devices } from '@playwright/test';

import { ownerLogin } from '../auth/signIn';

import {
    signInOnMobile,
    openProfileLinkOnMobile,
} from '../auth/mobileNav';

import { mockArtistsApi } from './artistFixtures';

test.use({
    ...devices['iPhone 13'],
    defaultBrowserType: 'chromium',
});

test.describe('SLK-52 Artist management on mobile', () => {
    test.skip(
        !ownerLogin.email || !ownerLogin.password,
        'Auth0 owner test credentials are not set.',
    );

    test.describe.configure({
        timeout: 90_000,
    });

    test.beforeEach(async ({ page }) => {
        await mockArtistsApi(page);

        await signInOnMobile(page, ownerLogin);

        await openProfileLinkOnMobile(
            page,
            'Gestion des artistes',
        );

        await expect(page).toHaveURL(/\/owner\/artists$/);
    });

    test('opens, edits and saves an artist profile on mobile', async ({
                                                                          page,
                                                                      }) => {
        const list = page.locator('.owner-clients-list');

        await list.getByRole('button', {
            name: /Charlotte Bouchard/,
        }).click();

        const dialog = page.getByRole('dialog');

        await expect(dialog).toBeVisible();

        await expect(
            dialog.getByLabel(/nom complet|full name/i),
        ).toHaveValue('Charlotte Bouchard');

        await dialog.getByRole('button', {
            name: /modifier le profil|edit profile/i,
        }).click();

        const notes = dialog.getByLabel(
            /notes privées du propriétaire|private owner notes/i,
        );

        await notes.fill('Updated on mobile.');

        await dialog.getByRole('button', {
            name: /enregistrer les modifications|save changes/i,
        }).click();

        await expect(
            dialog.locator('.owner-clients-success'),
        ).toBeVisible();

        await expect(notes).toHaveValue('Updated on mobile.');

        await dialog.getByRole('button', {
            name: /retour aux artistes|back to artists/i,
        }).click();

        await expect(dialog).toHaveCount(0);

        await list.getByRole('button', {
            name: /Charlotte Bouchard/,
        }).click();

        await expect(
            page.getByRole('dialog').getByLabel(
                /notes privées du propriétaire|private owner notes/i,
            ),
        ).toHaveValue('Updated on mobile.');
    });

    test('preserves search results after closing a profile', async ({
                                                                        page,
                                                                    }) => {
        const search = page.getByRole('searchbox');
        const list = page.locator('.owner-clients-list');

        await expect(
            list.getByRole('button', {
                name: /Emma Gagnon/,
            }),
        ).toBeVisible();

        await search.fill('Charlotte');

        await expect(
            list.getByRole('button', {
                name: /Emma Gagnon/,
            }),
        ).toHaveCount(0);

        await list.getByRole('button', {
            name: /Charlotte Bouchard/,
        }).click();

        const dialog = page.getByRole('dialog');

        await expect(dialog).toBeVisible();

        await dialog.getByRole('button', {
            name: /retour aux artistes|back to artists/i,
        }).click();

        await expect(dialog).toHaveCount(0);
        await expect(search).toHaveValue('Charlotte');

        await expect(
            list.getByRole('button', {
                name: /Charlotte Bouchard/,
            }),
        ).toBeVisible();

        await expect(
            list.getByRole('button', {
                name: /Emma Gagnon/,
            }),
        ).toHaveCount(0);
    });
});