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

    test('owner can access the resource management page from the mobile sidebar', async ({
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

        await dashboard.sidebar.getByRole('link', {
            name: /^(Manage resources|Gérer les ressources)$/,
        }).click();

        await expect(page)
            .toHaveURL(/\/owner\/resources$/);

        await expect(
            dashboard.sidebarToggle,
        ).toHaveAttribute('aria-expanded', 'false');

        await expect(
            dashboard.sidebar,
        ).toBeHidden();

        await expect(
            page.getByRole('heading', {
                level: 1,
                name: /^(Manage resources|Gérer les ressources)$/,
            }),
        ).toBeVisible();

        const resourcePage =
            page.locator('.owner-resources');

        await expect(resourcePage).toBeVisible();

        const resourceSwitch =
            resourcePage.getByRole('switch').first();

        await expect(resourceSwitch).toBeVisible();
        await expect(resourceSwitch).toBeEnabled();

        const viewport = page.viewportSize();

        expect(viewport).not.toBeNull();

        const pageBounds =
            await resourcePage.boundingBox();

        expect(pageBounds).not.toBeNull();

        expect(pageBounds!.x)
            .toBeGreaterThanOrEqual(0);

        expect(pageBounds!.x + pageBounds!.width)
            .toBeLessThanOrEqual(viewport!.width + 1);

        const buttonBounds =
            await resourceSwitch.boundingBox();

        expect(buttonBounds).not.toBeNull();

        expect(buttonBounds!.width)
            .toBeGreaterThanOrEqual(44);

        expect(buttonBounds!.height)
            .toBeGreaterThanOrEqual(44);

        const hasHorizontalOverflow =
            await page.evaluate(() =>
                document.documentElement.scrollWidth >
                window.innerWidth + 1,
            );

        expect(hasHorizontalOverflow).toBe(false);

        await expect(
            page.getByRole('dialog'),
        ).toHaveCount(0);

        await dashboard.sidebarToggle.click();

        await expect(
            dashboard.sidebar.getByRole('link', {
                name: /^(Manage resources|Gérer les ressources)$/,
            }),
        ).toHaveAttribute('aria-current', 'page');

        await dashboard.sidebar.getByRole('link', {
            name: /^(Owner Overview|Aperçu du propriétaire)$/,
        }).click();

        await expect(page)
            .toHaveURL(/\/owner\/dashboard$/);

        await expect(
            dashboard.sidebar,
        ).toBeHidden();
    });
});