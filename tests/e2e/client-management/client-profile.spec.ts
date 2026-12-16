import { test, expect, type Page } from '@playwright/test';

import {
    clientLogin,
    ownerLogin,
    artistLogin,
    signIn,
    openInApp,
} from '../auth/signIn';

import {
    mockClientProfileApi,
    profile,
} from './clientProfileFixtures';

async function openProfile(page: Page) {
    await signIn(page, clientLogin);
    await mockClientProfileApi(page);

    await page.getByRole('button', {
        name: 'EN',
        exact: true,
    }).click();

    await page.getByRole('button', {
        name: 'Profile menu',
    }).click();

    await page.getByRole('link', {
        name: 'My profile',
        exact: true,
    }).click();

    await expect(
        page.getByRole('heading', { name: 'My profile' })
    ).toBeVisible();

    await expect(
        page.getByLabel('Full name', { exact: true })
    ).toHaveValue(profile.fullName);
}

test('a signed-out visitor cannot access the client profile', async ({
    page,
}) => {
    await page.goto('/client/profile');

    await expect(
        page.getByRole('heading', {
            name: /Access denied|Accès refusé/,
        })
    ).toBeVisible();
});

test.describe('Client profile desktop', () => {
    test.skip(
        !clientLogin.email || !clientLogin.password,
        'Auth0 client credentials are not set.'
    );

    test.describe.configure({ timeout: 90_000 });

    test('opens the profile from the dropdown', async ({ page }) => {
        await openProfile(page);

        await expect(page).toHaveURL(/\/client\/profile$/);

        await expect(
            page.getByLabel('Email address')
        ).toHaveValue(profile.email);

        await expect(
            page.getByLabel('Full name', { exact: true })
        ).not.toBeEditable();
    });

    test('updates personal information and retrieves updated data', async ({
        page,
    }) => {
        await openProfile(page);

        await page.getByRole('button', {
            name: 'Edit profile',
        }).click();

        await page.getByLabel('Full name', { exact: true }).fill('Maria Updated');

        await page.getByLabel('Email address')
            .fill('updated@example.com');

        await page.getByLabel('Phone number (optional)')
            .fill('5145559999');

        const requestPromise = page.waitForRequest(request =>
            request.url().endsWith('/api/v1/clients/me') &&
            request.method() === 'PUT'
        );

        await page.getByRole('button', {
            name: 'Save changes',
        }).click();

        const request = await requestPromise;

        expect(request.postDataJSON()).toEqual({
            fullName: 'Maria Updated',
            email: 'updated@example.com',
            phoneNumber: '5145559999',
        });

        await expect(
            page.getByText(
                'Your profile has been updated successfully.'
            )
        ).toBeVisible();

        // Navigate away and return without losing the Auth0 token.
        await openInApp(page, '/');
        await openInApp(page, '/client/profile');

        await expect(
            page.getByLabel('Full name', { exact: true })
        ).toHaveValue('Maria Updated');

        await expect(
            page.getByLabel('Email address')
        ).toHaveValue('updated@example.com');
    });

    test('rejects invalid profile information', async ({ page }) => {
        await openProfile(page);

        await page.getByRole('button', {
            name: 'Edit profile',
        }).click();

        await page.getByLabel('Full name', { exact: true }).fill('123456');

        await page.getByLabel('Email address').fill('invalid');

        await page.getByLabel('Phone number (optional)')
            .fill('123');

        await page.getByRole('button', {
            name: 'Save changes',
        }).click();

        await expect(page.getByLabel('Full name', { exact: true }))
            .toHaveAttribute('aria-invalid', 'true');

        await expect(page.getByLabel('Email address'))
            .toHaveAttribute('aria-invalid', 'true');

        await expect(page.getByLabel('Phone number (optional)'))
            .toHaveAttribute('aria-invalid', 'true');

        await expect(
            page.getByLabel('Full name', { exact: true })
        ).toBeFocused();
    });

    test('cancels unsaved modifications', async ({ page }) => {
        await openProfile(page);

        await page.getByRole('button', {
            name: 'Edit profile',
        }).click();

        await page.getByLabel('Full name', { exact: true }).fill('Unsaved Name');

        await page.getByRole('button', {
            name: 'Cancel',
            exact: true,
        }).click();

        await expect(
            page.getByLabel('Full name', { exact: true })
        ).toHaveValue(profile.fullName);

        await expect(
            page.getByLabel('Full name', { exact: true })
        ).not.toBeEditable();
    });

    test('localizes the profile and validation messages', async ({
        page,
    }) => {
        await openProfile(page);

        await page.getByRole('button', {
            name: 'FR',
            exact: true,
        }).click();

        await expect(
            page.getByRole('heading', { name: 'Mon profil' })
        ).toBeVisible();

        await expect(
            page.getByLabel('Nom complet', { exact: true })
        ).toBeVisible();

        await expect(
            page.getByLabel('Adresse courriel')
        ).toBeVisible();

        await page.getByRole('button', {
            name: 'Modifier le profil',
        }).click();

        await page.getByLabel('Nom complet', { exact: true }).fill('123');

        await page.getByRole('button', {
            name: 'Enregistrer les modifications',
        }).click();

        await expect(
            page.getByText(
                'Entrez un nom valide, sans chiffres ni symboles non autorisés.'
            )
        ).toBeVisible();
    });
});

for (const { role, login } of [
    { role: 'owner', login: ownerLogin },
    { role: 'artist', login: artistLogin },
]) {
    test(`${role} cannot access the client profile`, async ({
        page,
    }) => {
        test.skip(
            !login.email || !login.password,
            `Auth0 ${role} credentials are not set.`
        );

        test.setTimeout(90_000);

        await signIn(page, login);

        await page.getByRole('button', {
            name: 'EN',
            exact: true,
        }).click();

        await page.getByRole('button', {
            name: 'Profile menu',
        }).click();

        await expect(
            page.getByRole('link', {
                name: 'My profile',
                exact: true,
            })
        ).toHaveCount(0);

        await openInApp(page, '/client/profile');

        await expect(
            page.getByRole('heading', {
                name: 'Access denied',
            })
        ).toBeVisible();
    });
}