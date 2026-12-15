import { test, expect } from '@playwright/test';

import {
    openInApp,
    ownerLogin,
    clientLogin,
    artistLogin,
    signIn,
} from '../auth/signIn';

import {
    artistsUrl,
    mockArtistsApi,
} from './artistFixtures';

test.describe('SLK-52 Owner artist management', () => {
    test.skip(
        !ownerLogin.email || !ownerLogin.password,
        'Auth0 owner test credentials are not set.',
    );

    test.describe.configure({
        timeout: 90_000,
    });

    test.beforeEach(async ({ page }) => {
        await mockArtistsApi(page);
        await signIn(page, ownerLogin);

        await page.getByRole('button', {
            name: 'Profile menu',
        }).click();

        await page.getByRole('link', {
            name: /gestion des artistes|artist management/i,
        }).click();

        await expect(page).toHaveURL(/\/owner\/artists$/);
    });

    test('browses, searches and opens an artist profile', async ({
                                                                     page,
                                                                 }) => {
        const list = page.locator('.owner-clients-list');

        await expect(
            list.getByRole('button', {
                name: /Charlotte Bouchard/,
            }),
        ).toBeVisible();

        await expect(
            list.getByRole('button', {
                name: /Emma Gagnon/,
            }),
        ).toBeVisible();

        await page.getByRole('searchbox').fill('Charlotte');

        await expect(
            list.getByRole('button', {
                name: /Emma Gagnon/,
            }),
        ).toHaveCount(0);

        await list.getByRole('button', {
            name: /Charlotte Bouchard/,
        }).click();

        await expect(
            page.getByLabel(/nom complet|full name/i),
        ).toHaveValue('Charlotte Bouchard');

        await expect(
            page.getByLabel(/adresse courriel|email address/i),
        ).toHaveValue('charlotte@example.com');

        await expect(
            page.getByLabel(/numéro de téléphone|phone number/i),
        ).toHaveValue('5145550104');

        await expect(
            page.getByLabel(
                /notes privées du propriétaire|private owner notes/i,
            ),
        ).toHaveValue('Prefers morning appointments.');
    });

    test('edits and saves artist information and notes', async ({
                                                                    page,
                                                                }) => {
        const list = page.locator('.owner-clients-list');

        await list.getByRole('button', {
            name: /Charlotte Bouchard/,
        }).click();

        await page.getByRole('button', {
            name: /modifier le profil|edit profile/i,
        }).click();

        const name = page.getByLabel(/nom complet|full name/i);

        const email = page.getByLabel(
            /adresse courriel|email address/i,
        );

        const phone = page.getByLabel(
            /numéro de téléphone|phone number/i,
        );

        const notes = page.getByLabel(
            /notes privées du propriétaire|private owner notes/i,
        );

        await name.fill('Charlotte Updated');
        await email.fill('updated@example.com');
        await phone.fill('5145559999');
        await notes.fill('Updated private notes.');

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

        await expect(name).toHaveValue('Charlotte Updated');
        await expect(name).toHaveAttribute('readonly', '');

        await list.getByRole('button', {
            name: /Emma Gagnon/,
        }).click();

        await expect(name).toHaveValue('Emma Gagnon');

        await list.getByRole('button', {
            name: /Charlotte Updated/,
        }).click();

        await expect(email).toHaveValue('updated@example.com');
        await expect(phone).toHaveValue('5145559999');
        await expect(notes).toHaveValue('Updated private notes.');
    });

    test('supports French and English translations', async ({
                                                                page,
                                                            }) => {
        await expect(
            page.getByRole('heading', {
                name: 'Gestion des artistes',
                exact: true,
            }),
        ).toBeVisible();

        await page.getByRole('button', {
            name: 'EN',
            exact: true,
        }).click();

        await expect(
            page.getByRole('heading', {
                name: 'Artist management',
                exact: true,
            }),
        ).toBeVisible();

        await page.getByRole('button', {
            name: 'FR',
            exact: true,
        }).click();

        await expect(
            page.getByRole('heading', {
                name: 'Gestion des artistes',
                exact: true,
            }),
        ).toBeVisible();
    });
});

test.describe('SLK-52 Unauthorized access', () => {
    test('signed-out visitors cannot access artist management', async ({
                                                                           page,
                                                                       }) => {
        await page.goto(artistsUrl);

        await expect(
            page.getByRole('heading', {
                name: /accès refusé|access denied/i,
            }),
        ).toBeVisible();

        await expect(
            page.locator('.owner-clients'),
        ).toHaveCount(0);
    });

    for (const [role, credentials] of [
        ['client', clientLogin],
        ['artist', artistLogin],
    ] as const) {
        test(`${role} cannot access artist management`, async ({
                                                                   page,
                                                               }) => {
            test.skip(
                !credentials.email || !credentials.password,
                `Auth0 ${role} credentials are not set.`,
            );

            test.setTimeout(90_000);

            await signIn(page, credentials);
            await openInApp(page, artistsUrl);

            await expect(
                page.getByRole('heading', {
                    name: /accès refusé|access denied/i,
                }),
            ).toBeVisible();

            await expect(
                page.locator('.owner-clients'),
            ).toHaveCount(0);
        });
    }
});