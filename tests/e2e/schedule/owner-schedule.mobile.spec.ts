
import {
    test,
    expect,
    devices,
} from '@playwright/test';

import {
    mockScheduleApi,
    scheduleUrl,
} from './scheduleFixtures';
import { openInApp, ownerLogin } from '../auth/signIn';
import { signInOnMobile } from '../auth/mobileNav';

test.use({
    ...devices['iPhone 13'],
    defaultBrowserType: 'chromium',
});

test.describe('Owner schedule on mobile', () => {
    // The owner pages need an Owner login (E2E_OWNER_EMAIL /
    // E2E_OWNER_PASSWORD); skipped when it is not set.
    test.skip(
        !ownerLogin.email || !ownerLogin.password,
        'Auth0 owner test credentials are not set.',
    );
    test.describe.configure({ timeout: 90_000 });

    test.beforeEach(async ({ page }) => {
        await mockScheduleApi(page);
        await signInOnMobile(page, ownerLogin);
    });

    test('displays the daily schedule on mobile', async ({
                                                             page,
                                                         }) => {
        await openInApp(page, scheduleUrl);

        await expect(
            page.getByText('Sophie Tremblay', {
                exact: true,
            }),
        ).toBeVisible();

        await expect(
            page.getByRole('searchbox'),
        ).toBeVisible();
    });

    test('switches to the weekly calendar on mobile', async ({
                                                                 page,
                                                             }) => {
        await openInApp(page, scheduleUrl);

        await page.locator('.owner-schedule')
            .getByRole('button', {
                name: /^(semaine|week)$/i,
            }).click();

        await expect(page).toHaveURL(/view=week/);

        await expect(
            page.locator('.calendar-grid'),
        ).toBeVisible();

        const gridWidth = await page
            .locator('.calendar-grid')
            .evaluate(element => element.scrollWidth);

        const viewportWidth =
            page.viewportSize()?.width ?? 390;

        expect(gridWidth).toBeGreaterThan(
            viewportWidth,
        );
    });

    test('opens appointment details on mobile', async ({
                                                           page,
                                                       }) => {
        await openInApp(page, scheduleUrl);

        await page.locator(
            '.owner-schedule a[href*="/appointments/appointment-1"]',
        ).click();

        await expect(page).toHaveURL(
            /\/appointments\/appointment-1/,
        );

        await expect(
            page.getByText('Sophie Tremblay', {
                exact: true,
            }),
        ).toBeVisible();

        await expect(
            page.getByText('sophie@example.com', {
                exact: true,
            }),
        ).toBeVisible();
    });
});
