import {
    test,
    expect,
    devices,
    type Page,
} from '@playwright/test';

import { clientLogin } from '../auth/signIn';

import {
    signInOnMobile,
    openProfileLinkOnMobile,
} from '../auth/mobileNav';

import {
    mockClientProfileApi,
    profile,
} from './clientProfileFixtures';

test.use({
    ...devices['iPhone 13'],
    defaultBrowserType: 'chromium',
});

async function openProfile(page: Page) {
    await signInOnMobile(page, clientLogin);

    await mockClientProfileApi(page);

    await page.getByRole('button', {
        name: 'FR',
        exact: true,
    }).click();

    await openProfileLinkOnMobile(page, 'Mon profil');

    await expect(
        page.getByRole('heading', { name: 'Mon profil' })
    ).toBeVisible();

    await expect(
        page.getByLabel('Nom complet', { exact: true })
    ).toHaveValue(profile.fullName);
}

test('a signed-out mobile visitor cannot access the profile', async ({
    page,
}) => {
    await page.goto('/client/profile');

    await expect(
        page.getByRole('heading', {
            name: /Accès refusé|Access denied/,
        })
    ).toBeVisible();
});

test.describe('Client profile mobile', () => {
    test.skip(
        !clientLogin.email || !clientLogin.password,
        'Auth0 client credentials are not set.'
    );

    test.describe.configure({ timeout: 90_000 });

    test('opens the profile from mobile navigation', async ({
        page,
    }) => {
        await openProfile(page);

        await expect(page).toHaveURL(/\/client\/profile$/);

        await expect(
            page.getByLabel('Adresse courriel')
        ).toBeVisible();

        await expect(
            page.getByLabel('Numéro de téléphone (facultatif)')
        ).toBeVisible();
    });

    test('updates a profile on mobile', async ({ page }) => {
        await openProfile(page);

        await page.getByRole('button', {
            name: 'Modifier le profil',
        }).click();

        await page.getByLabel('Nom complet', { exact: true })
            .fill('Maria Mobile');

        await page.getByRole('button', {
            name: 'Enregistrer les modifications',
        }).click();

        await expect(
            page.getByText(
                'Votre profil a été mis à jour avec succès.'
            )
        ).toBeVisible();

        await expect(
            page.getByLabel('Nom complet', { exact: true })
        ).toHaveValue('Maria Mobile');
    });

    test('displays validation errors on mobile', async ({
        page,
    }) => {
        await openProfile(page);

        await page.getByRole('button', {
            name: 'Modifier le profil',
        }).click();

        await page.getByLabel('Adresse courriel')
            .fill('invalid-email');

        await page.getByRole('button', {
            name: 'Enregistrer les modifications',
        }).click();

        await expect(
            page.getByLabel('Adresse courriel')
        ).toHaveAttribute('aria-invalid', 'true');
    });

    test('the profile form fits within the mobile viewport', async ({
        page,
    }) => {
        await openProfile(page);

        await page.getByRole('button', {
            name: 'Modifier le profil',
        }).click();

        const panel =
            page.locator('.client-profile-panel');

        const bounds = await panel.boundingBox();

        const viewport = page.viewportSize();

        expect(bounds).not.toBeNull();
        expect(viewport).not.toBeNull();

        expect(bounds!.x).toBeGreaterThanOrEqual(0);

        expect(bounds!.x + bounds!.width)
            .toBeLessThanOrEqual(viewport!.width + 1);

        await expect(
            page.getByRole('button', {
                name: 'Enregistrer les modifications',
            })
        ).toBeVisible();

        await expect(
            page.getByRole('button', { name: 'Annuler' })
        ).toBeVisible();
    });
});