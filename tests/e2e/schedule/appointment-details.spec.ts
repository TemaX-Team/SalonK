
import { test, expect } from '@playwright/test';

import {
    mockScheduleApi,
    scheduleUrl,
} from './scheduleFixtures';
import { openInApp, ownerLogin, signIn } from '../auth/signIn';

test.describe('Owner appointment details', () => {
    // The owner pages need an Owner login (E2E_OWNER_EMAIL /
    // E2E_OWNER_PASSWORD); skipped when it is not set.
    test.skip(
        !ownerLogin.email || !ownerLogin.password,
        'Auth0 owner test credentials are not set.',
    );
    test.describe.configure({ timeout: 90_000 });

    test.beforeEach(async ({ page }) => {
        await mockScheduleApi(page);
        await signIn(page, ownerLogin);
    });

    test('opens saved appointment details from the schedule', async ({
                                                                         page,
                                                                     }) => {
        await openInApp(page, scheduleUrl);

        const schedule = page.locator('.owner-schedule');

        await schedule.locator(
            'a[href*="/appointments/appointment-1"]',
        ).click();

        await expect(page).toHaveURL(
            /\/appointments\/appointment-1/,
        );

        await expect(
            schedule.getByText('Sophie Tremblay', {
                exact: true,
            }),
        ).toBeVisible();

        await expect(
            schedule.getByText('sophie@example.com', {
                exact: true,
            }),
        ).toBeVisible();

        await expect(
            schedule.getByText('514-555-0100', {
                exact: true,
            }),
        ).toBeVisible();

        await expect(
            schedule.getByText(
                'Integration test appointment',
                { exact: true },
            ),
        ).toBeVisible();
    });

    test('opens appointment details from the weekly calendar', async ({
                                                                          page,
                                                                      }) => {
        await openInApp(page, '/owner/schedule?date=2026-12-01&view=week',
        );

        await page.locator(
            '.calendar-event[href*="/appointments/appointment-1"]',
        ).click();

        await expect(page).toHaveURL(
            /\/appointments\/appointment-1/,
        );

        await expect(
            page.getByText('sophie@example.com', {
                exact: true,
            }),
        ).toBeVisible();
    });

    test('returns to the original date and weekly view', async ({
                                                                    page,
                                                                }) => {
        await openInApp(page, '/owner/schedule?date=2026-12-01&view=week',
        );

        await page.locator(
            '.calendar-event[href*="/appointments/appointment-1"]',
        ).click();

        await expect(page).toHaveURL(
            /\/appointments\/appointment-1/,
        );

        await page.locator(
            '.owner-schedule a[href="/owner/schedule?date=2026-12-01&view=week"]',
        ).click();

        await expect(page).toHaveURL(
            /\/owner\/schedule\?date=2026-12-01&view=week$/,
        );

        await expect(
            page.locator('.calendar-grid'),
        ).toBeVisible();
    });

    test('handles a missing appointment', async ({
                                                     page,
                                                 }) => {
        await openInApp(page, '/owner/schedule/appointments/missing-appointment',
        );

        await expect(
            page.locator('.owner-schedule')
                .getByRole('alert'),
        ).toBeVisible();

        await expect(
            page.getByText('sophie@example.com', {
                exact: true,
            }),
        ).toHaveCount(0);
    });
});
