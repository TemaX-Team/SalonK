import {
    test,
    expect,
    devices,
} from '@playwright/test';

import {
    hasOwnerLogin,
    OwnerDashboard,
} from './ownerDashboardFixtures';

import { ownerLogin } from '../auth/signIn';

import { signInOnMobile } from
    '../auth/mobileNav';

test.use({
    ...devices['iPhone 13'],
    defaultBrowserType: 'chromium',
});

test.describe('Resource availability on mobile', () => {
    test.skip(
        !hasOwnerLogin,
        'Auth0 owner test credentials are not set.',
    );

    test.describe.configure({
        timeout: 90_000,
    });

    test('owner can access resource management from the mobile sidebar', async ({
        page,
    }) => {
        await signInOnMobile(page, ownerLogin);

        const dashboard = new OwnerDashboard(page);

        await dashboard.open();

        await expect(
            dashboard.sidebarToggle,
        ).toBeVisible();

        await expect(
            dashboard.sidebar,
        ).toBeHidden();

        await dashboard.sidebarToggle.click();

        await expect(
            dashboard.sidebar,
        ).toBeVisible();

        await dashboard.sidebar.getByRole('button', {
            name: /^(Manage resources|Gérer les ressources)$/,
        }).click();

        const dialog = page.getByRole('dialog', {
            name: /^(Manage resource availability|Gérer la disponibilité des ressources)$/,
        });

        await expect(dialog).toBeVisible();

        const resourceSwitch =
            dialog.getByRole('switch').first();

        await expect(resourceSwitch).toBeVisible();
        await expect(resourceSwitch).toBeEnabled();

        const bounds = await dialog.boundingBox();
        const viewport = page.viewportSize();

        expect(bounds).not.toBeNull();
        expect(viewport).not.toBeNull();

        expect(bounds!.x)
            .toBeGreaterThanOrEqual(0);

        expect(bounds!.x + bounds!.width)
            .toBeLessThanOrEqual(viewport!.width + 1);

        const buttonBounds =
            await resourceSwitch.boundingBox();

        expect(buttonBounds).not.toBeNull();

        expect(buttonBounds!.width)
            .toBeGreaterThanOrEqual(44);

        expect(buttonBounds!.height)
            .toBeGreaterThanOrEqual(44);

        await dialog.getByRole('button', {
            name: /^(Close|Fermer)$/,
            exact: true,
        }).last().click();

        await expect(dialog).toHaveCount(0);
    });
});