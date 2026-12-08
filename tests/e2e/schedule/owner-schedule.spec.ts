
import { test, expect } from '@playwright/test';

import {
    appointments,
    mockScheduleApi,
    scheduleUrl,
} from './scheduleFixtures';
import { openInApp, ownerLogin, signIn } from '../auth/signIn';

test.describe('Owner salon schedule', () => {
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

        await openInApp(page, scheduleUrl);
    });

    test('displays the daily schedule', async ({ page }) => {
        await expect(
            page.getByText('Sophie Tremblay', {
                exact: true,
            }),
        ).toBeVisible();

        await expect(
            page.getByText('Emma Gagnon', {
                exact: true,
            }),
        ).toBeVisible();

        await expect(
            page.getByText('Olivia Roy', {
                exact: true,
            }),
        ).toHaveCount(0);

        await expect(
            page.locator('.owner-schedule table'),
        ).toBeVisible();
    });

    test('switches between daily and weekly views', async ({
                                                               page,
                                                           }) => {
        const schedule = page.locator('.owner-schedule');

        await schedule.getByRole('button', {
            name: /^(semaine|week)$/i,
        }).click();

        await expect(page).toHaveURL(/view=week/);

        await expect(
            schedule.locator('.calendar-grid'),
        ).toBeVisible();

        await expect(
            schedule.getByText('Sophie Tremblay', {
                exact: true,
            }),
        ).toBeVisible();

        await schedule.getByRole('button', {
            name: /^(jour|day)$/i,
        }).click();

        await expect(page).toHaveURL(/view=day/);

        await expect(
            schedule.locator('table'),
        ).toBeVisible();
    });

    test('searches by client name', async ({ page }) => {
        await expect(
            page.getByText('Sophie Tremblay', {
                exact: true,
            }),
        ).toBeVisible();

        await page.getByRole('searchbox').fill('Sophie');

        await expect(
            page.getByText('Sophie Tremblay', {
                exact: true,
            }),
        ).toBeVisible();

        await expect(
            page.getByText('Emma Gagnon', {
                exact: true,
            }),
        ).toHaveCount(0);
    });

    test('searches by client email', async ({ page }) => {
        await expect(
            page.getByText('Emma Gagnon', {
                exact: true,
            }),
        ).toBeVisible();

        await page
            .getByRole('searchbox')
            .fill('emma@example.com');

        await expect(
            page.getByText('Emma Gagnon', {
                exact: true,
            }),
        ).toBeVisible();

        await expect(
            page.getByText('Sophie Tremblay', {
                exact: true,
            }),
        ).toHaveCount(0);
    });

    test('filters cancelled appointments', async ({
                                                      page,
                                                  }) => {
        const schedule = page.locator('.owner-schedule');

        await expect(
            schedule.getByText('Sophie Tremblay', {
                exact: true,
            }),
        ).toBeVisible();

        await schedule
            .getByRole('combobox')
            .selectOption('Cancelled');

        await expect(
            schedule.getByText('Olivia Roy', {
                exact: true,
            }),
        ).toBeVisible();

        await expect(
            schedule.getByText('Sophie Tremblay', {
                exact: true,
            }),
        ).toHaveCount(0);
    });

    test('displays an empty schedule on another date', async ({
                                                                  page,
                                                              }) => {
        await page
            .locator('.owner-schedule input[type="date"]')
            .fill('2026-12-03');

        await expect(page).toHaveURL(
            /date=2026-12-03/,
        );

        await expect(
            page.getByText('Sophie Tremblay', {
                exact: true,
            }),
        ).toHaveCount(0);

        await expect(
            page.locator('.owner-schedule').getByRole('status'),
        ).toContainText(
            /aucun|no appointment/i,
        );
    });

    test('displays updated appointments after refresh', async ({
                                                                   page,
                                                               }) => {
        const api = await mockScheduleApi(page);

        await page.locator('.owner-schedule')
            .getByRole('button', { name: /actualiser|refresh/i })
            .click();

        await expect(
            page.getByText('Sophie Tremblay', {
                exact: true,
            }),
        ).toBeVisible();

        api.setAppointments([
            {
                ...appointments[0],
                clientName: 'Updated Client',
            },
            {
                ...appointments[1],
                status: 'Cancelled',
            },
            {
                ...appointments[2],
            },
            {
                ...appointments[0],
                appointmentId: 'appointment-4',
                clientName: 'New Test Client',
                clientEmail: 'new@example.com',
                startTime: '2026-12-01T15:00:00-05:00',
                endTime: '2026-12-01T16:00:00-05:00',
            },
        ]);

        await page.locator('.owner-schedule').getByRole(
            'button',
            { name: /actualiser|rafraîchir|refresh/i },
        ).click();

        await expect(
            page.getByText('Updated Client', {
                exact: true,
            }),
        ).toBeVisible();

        await expect(
            page.getByText('New Test Client', {
                exact: true,
            }),
        ).toBeVisible();

        await expect(
            page.getByText('Emma Gagnon', {
                exact: true,
            }),
        ).toHaveCount(0);
    });

    test('switches schedule language between French and English', async ({
                                                                             page,
                                                                         }) => {
        const schedule = page.locator('.owner-schedule');

        await expect(
            schedule.getByText('Maquillage', {
                exact: true,
            }),
        ).toBeVisible();

        await page.getByRole('button', {
            name: 'EN',
            exact: true,
        }).click();

        await expect(
            schedule.getByText('Makeup', {
                exact: true,
            }),
        ).toBeVisible();

        await page.getByRole('button', {
            name: 'FR',
            exact: true,
        }).click();

        await expect(
            schedule.getByText('Maquillage', {
                exact: true,
            }),
        ).toBeVisible();
    });

    test('handles forbidden schedule access', async ({
                                                         page,
                                                     }) => {
        await page.route(
            /\/api\/v[12]\/schedule(?:\?.*)?$/,
            async route => {
                await route.fulfill({
                    status: 403,
                    json: {
                        code: 'FORBIDDEN',
                    },
                });
            },
        );

        await page.locator('.owner-schedule')
            .getByRole('button', { name: /actualiser|refresh/i })
            .click();

        await expect(
            page.locator('.owner-schedule')
                .getByRole('alert'),
        ).toBeVisible();

        await expect(
            page.getByText('Sophie Tremblay', {
                exact: true,
            }),
        ).toHaveCount(0);
    });
});
