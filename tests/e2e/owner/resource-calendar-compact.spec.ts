
import {
    test,
    expect,
    hasOwnerLogin,
} from './ownerDashboardFixtures';

import { openInApp } from '../auth/signIn';

import type { Page } from '@playwright/test';

const scheduleUrl = '/artist/schedule';
const testDate = '2026-12-15';

function generateResources(count: number) {
    return Array.from(
        { length: count },
        (_, index) => ({
            resourceId: index + 1,
            resourceType: index % 2 === 0 ? 0 : 1,
            availabilityStatus: 0,
            occupancies: [
                {
                    referenceId: index + 100,
                    source: 'Reservation',
                    startTime: `${testDate}T15:00:00Z`,
                    endTime: `${testDate}T16:00:00Z`,
                    isMine: index === 0,
                },
            ],
        }),
    );
}

async function openSchedule(
    page: Page,
    resourceCount: number,
) {
    await page.setViewportSize({
        width: 1440,
        height: 1000,
    });

    await page.route(
        /\/api\/v1\/reservations\/schedule\?/,
        async route => {
            await route.fulfill({
                status: 200,
                json: generateResources(resourceCount),
            });
        },
    );

    await openInApp(page, scheduleUrl);

    await expect(
        page.locator('.resource-schedule'),
    ).toBeVisible();

    await page.getByRole('button', {
        name: /^(Day|Jour)$/i,
    }).click();

    await page.locator(
        '.resource-schedule input[type="date"]',
    ).fill(testDate);

    await expect(
        page.locator('.resource-calendar-event'),
    ).toHaveCount(resourceCount);
}

test.describe('Responsive resource calendar', () => {
    test.skip(
        !hasOwnerLogin,
        'Auth0 owner test credentials are not set.',
    );

    test.describe.configure({
        timeout: 90_000,
    });

    test('wide reservation cards display full information', async ({
        ownerDashboard,
    }) => {
        const page = ownerDashboard.page;

        await openSchedule(page, 2);

        await page.getByRole('button', {
            name: 'EN',
            exact: true,
        }).click();

        const events = page.locator(
            '.resource-calendar-event',
        );

        await expect(events).toHaveCount(2);

        for (const event of await events.all()) {
            await expect(
                event.locator('.resource-event-full'),
            ).toBeVisible();

            await expect(
                event.locator('.resource-event-compact'),
            ).toBeHidden();

            await expect(
                event.locator('.resource-event-full strong'),
            ).toBeVisible();

            await expect(
                event.locator('.resource-event-full span'),
            ).toBeVisible();

            await expect(
                event.locator('.resource-event-full small'),
            ).toBeVisible();
        }
    });

    test('narrow reservation cards display English abbreviations', async ({
        ownerDashboard,
    }) => {
        const page = ownerDashboard.page;

        await openSchedule(page, 20);

        await page.getByRole('button', {
            name: 'EN',
            exact: true,
        }).click();

        const chairs = page.locator(
            '.resource-calendar-event--chair',
        );

        const beds = page.locator(
            '.resource-calendar-event--bed',
        );

        await expect(chairs).toHaveCount(10);
        await expect(beds).toHaveCount(10);

        for (const chair of await chairs.all()) {
            await expect(
                chair.locator('.resource-event-compact'),
            ).toBeVisible();

            await expect(
                chair.locator('.resource-event-compact'),
            ).toHaveText('C');

            await expect(
                chair.locator('.resource-event-full'),
            ).toBeHidden();
        }

        for (const bed of await beds.all()) {
            await expect(
                bed.locator('.resource-event-compact'),
            ).toBeVisible();

            await expect(
                bed.locator('.resource-event-compact'),
            ).toHaveText('B');

            await expect(
                bed.locator('.resource-event-full'),
            ).toBeHidden();
        }
    });

    test('narrow reservation cards display French abbreviations', async ({
        ownerDashboard,
    }) => {
        const page = ownerDashboard.page;

        await openSchedule(page, 20);

        await page.getByRole('button', {
            name: 'FR',
            exact: true,
        }).click();

        const chairs = page.locator(
            '.resource-calendar-event--chair',
        );

        const beds = page.locator(
            '.resource-calendar-event--bed',
        );

        await expect(chairs).toHaveCount(10);
        await expect(beds).toHaveCount(10);

        for (const chair of await chairs.all()) {
            await expect(
                chair.locator('.resource-event-compact'),
            ).toBeVisible();

            await expect(
                chair.locator('.resource-event-compact'),
            ).toHaveText('C');
        }

        for (const bed of await beds.all()) {
            await expect(
                bed.locator('.resource-event-compact'),
            ).toBeVisible();

            await expect(
                bed.locator('.resource-event-compact'),
            ).toHaveText('L');
        }
    });

    test('compact reservations preserve their full tooltip and accessible name', async ({
        ownerDashboard,
    }) => {
        const page = ownerDashboard.page;

        await openSchedule(page, 20);

        await page.getByRole('button', {
            name: 'EN',
            exact: true,
        }).click();

        const reservation = page.locator(
            '.resource-calendar-event--mine',
        );

        await expect(reservation).toHaveCount(1);

        await expect(
            reservation.locator('.resource-event-compact'),
        ).toBeVisible();

        await expect(
            reservation.locator('.resource-event-full'),
        ).toBeHidden();

        await expect(reservation).toHaveAttribute(
            'title',
            /Chair #1.*Reservation #100/,
        );

        await expect(reservation).toHaveAccessibleName(
            /My reservation.*Chair #1.*Reservation #100/i,
        );

        await expect(
            reservation.locator('.resource-event-compact'),
        ).toHaveAttribute('aria-hidden', 'true');
    });

    test('compact reservations remain clickable', async ({
        ownerDashboard,
    }) => {
        const page = ownerDashboard.page;

        await openSchedule(page, 20);

        await page.route(
            /\/api\/v1\/reservations\/100$/,
            async route => {
                await route.fulfill({
                    status: 200,
                    json: {
                        reservationId: 100,
                        resourceId: 1,
                        resourceType: 'Chair',
                        artistName: 'Test Artist',
                        startTime: `${testDate}T15:00:00Z`,
                        endTime: `${testDate}T16:00:00Z`,
                        status: 'Active',
                        note: 'Test reservation',
                    },
                });
            },
        );

        const reservation = page.locator(
            '.resource-calendar-event--mine',
        );

        const compactLabel = reservation.locator(
            '.resource-event-compact',
        );

        await expect(compactLabel).toBeVisible();

        const responsePromise = page.waitForResponse(
            response =>
                /\/api\/v1\/reservations\/100$/
                    .test(response.url()) &&
                response.request().method() === 'GET',
        );

        await compactLabel.click();

        const response = await responsePromise;

        expect(response.status()).toBe(200);

        await expect(
            page.getByRole('dialog'),
        ).toBeVisible();

        await expect(
            page.getByRole('dialog')
                .getByText('Test Artist', {
                    exact: true,
                }),
        ).toBeVisible();
    });

    test('switches from full to compact display in weekly view', async ({
        ownerDashboard,
    }) => {
        const page = ownerDashboard.page;

        await openSchedule(page, 5);

        const event = page.locator(
            '.resource-calendar-event--mine',
        );

        await expect(
            event.locator('.resource-event-full'),
        ).toBeVisible();

        await page.getByRole('button', {
            name: /^(Week|Semaine)$/i,
        }).click();

        await expect(
            page.locator('.resource-calendar--week'),
        ).toBeVisible();

        await expect(
            event.locator('.resource-event-compact'),
        ).toBeVisible();

        await expect(
            event.locator('.resource-event-full'),
        ).toBeHidden();

        await page.getByRole('button', {
            name: /^(Day|Jour)$/i,
        }).click();

        await expect(
            event.locator('.resource-event-full'),
        ).toBeVisible();

        await expect(
            event.locator('.resource-event-compact'),
        ).toBeHidden();
    });

    test('displays compact unavailable resource indicators', async ({
        ownerDashboard,
    }) => {
        const page = ownerDashboard.page;

        await page.setViewportSize({
            width: 1440,
            height: 1000,
        });

        await page.route(
            /\/api\/v1\/reservations\/schedule\?/,
            async route => {
                const resources = generateResources(20)
                    .map(resource => ({
                        ...resource,
                        availabilityStatus: 1,
                        occupancies: [],
                    }));

                await route.fulfill({
                    status: 200,
                    json: resources,
                });
            },
        );

        await openInApp(page, scheduleUrl);

        await page.getByRole('button', {
            name: /^(Day|Jour)$/i,
        }).click();

        await page.getByRole('button', {
            name: 'EN',
            exact: true,
        }).click();

        const indicators = page.locator(
            '.resource-calendar-unavailable',
        );

        await expect(indicators).toHaveCount(20);

        for (let index = 0; index < 20; index++) {
            const indicator = indicators.nth(index);

            const compact = indicator.locator(
                '.resource-unavailable-compact',
            );

            await expect(compact).toBeVisible();

            await expect(compact).toHaveText(
                index % 2 === 0 ? 'C' : 'B',
            );

            await expect(
                indicator.locator('.resource-unavailable-full'),
            ).toBeHidden();
        }

        await expect(
            page.locator('.resource-calendar-event'),
        ).toHaveCount(0);
    });
});
