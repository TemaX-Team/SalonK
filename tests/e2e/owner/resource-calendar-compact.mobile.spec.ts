
import {
    test,
    expect,
    devices,
} from '@playwright/test';

import {
    hasOwnerLogin,
} from './ownerDashboardFixtures';

import {
    ownerLogin,
    openInApp,
} from '../auth/signIn';

import { signInOnMobile } from '../auth/mobileNav';

import type { Page } from '@playwright/test';

test.use({
    ...devices['iPhone 13'],
    defaultBrowserType: 'chromium',
});

const testDate = '2026-12-15';

function generateResources(
    count: number,
    unavailable = false,
) {
    return Array.from(
        { length: count },
        (_, index) => ({
            resourceId: index + 1,
            resourceType: index % 2 === 0 ? 0 : 1,
            availabilityStatus: unavailable ? 1 : 0,
            occupancies: unavailable
                ? []
                : [
                    {
                        referenceId: index + 100,
                        source: 'Reservation',
                        startTime:
                            `${testDate}T15:00:00Z`,
                        endTime:
                            `${testDate}T16:00:00Z`,
                        isMine: index === 0,
                    },
                ],
        }),
    );
}

async function openSchedule(
    page: Page,
    resourceCount: number,
    unavailable = false,
) {
    await signInOnMobile(page, ownerLogin);

    await page.route(
        /\/api\/v1\/reservations\/schedule\?/,
        async route => {
            await route.fulfill({
                status: 200,
                json: generateResources(
                    resourceCount,
                    unavailable,
                ),
            });
        },
    );

    await openInApp(
        page,
        '/artist/schedule',
    );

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
        page.locator('.resource-calendar--day'),
    ).toBeVisible();

    if (unavailable) {
        await expect(
            page.locator(
                '.resource-calendar-unavailable',
            ),
        ).toHaveCount(resourceCount);
    } else {
        await expect(
            page.locator('.resource-calendar-event'),
        ).toHaveCount(resourceCount);
    }
}

test.describe('Compact resource calendar on mobile', () => {
    test.skip(
        !hasOwnerLogin,
        'Auth0 owner test credentials are not set.',
    );

    test.describe.configure({
        timeout: 90_000,
    });

    test('wide mobile reservation cards retain full details', async ({
        page,
    }) => {
        await openSchedule(page, 1);

        const event = page.locator(
            '.resource-calendar-event',
        );

        await expect(event).toHaveCount(1);

        await expect(
            event.locator('.resource-event-full'),
        ).toBeVisible();

        await expect(
            event.locator('.resource-event-compact'),
        ).toBeHidden();
    });

    test('narrow mobile reservation cards display localized abbreviations', async ({
        page,
    }) => {
        await openSchedule(page, 8);

        const chairs = page.locator(
            '.resource-calendar-event--chair',
        );

        const beds = page.locator(
            '.resource-calendar-event--bed',
        );

        await expect(chairs).toHaveCount(4);
        await expect(beds).toHaveCount(4);

        for (const chair of await chairs.all()) {
            const compact = chair.locator(
                '.resource-event-compact',
            );

            await expect(compact).toBeVisible();
            await expect(compact).toHaveText('C');

            await expect(
                chair.locator('.resource-event-full'),
            ).toBeHidden();
        }

        for (const bed of await beds.all()) {
            const compact = bed.locator(
                '.resource-event-compact',
            );

            await expect(compact).toBeVisible();

            await expect(compact)
                .toHaveText(/^[BL]$/);

            await expect(
                bed.locator('.resource-event-full'),
            ).toBeHidden();
        }
    });

    test('compact reservations remain clickable on mobile', async ({
        page,
    }) => {
        await openSchedule(page, 8);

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
                        startTime:
                            `${testDate}T15:00:00Z`,
                        endTime:
                            `${testDate}T16:00:00Z`,
                        status: 'Active',
                        note: 'Mobile test reservation',
                    },
                });
            },
        );

        const reservation = page.locator(
            '.resource-calendar-event--mine',
        );

        await expect(reservation).toHaveCount(1);

        const compact = reservation.locator(
            '.resource-event-compact',
        );

        await expect(compact).toBeVisible();

        const responsePromise =
            page.waitForResponse(response =>
                /\/api\/v1\/reservations\/100$/
                    .test(response.url()) &&
                response.request().method() === 'GET',
            );

        await compact.tap();

        const response = await responsePromise;

        expect(response.status()).toBe(200);

        const dialog = page.getByRole('dialog');

        await expect(dialog).toBeVisible();

        await expect(
            dialog.getByText('Test Artist', {
                exact: true,
            }),
        ).toBeVisible();
    });

    test('multiple resources do not cause page overflow', async ({
        page,
    }) => {
        await openSchedule(page, 10);

        const calendar = page.locator(
            '.resource-calendar-scroll',
        );

        await expect(calendar).toBeVisible();

        const viewport = page.viewportSize();
        const bounds = await calendar.boundingBox();

        expect(viewport).not.toBeNull();
        expect(bounds).not.toBeNull();

        expect(bounds!.x)
            .toBeGreaterThanOrEqual(0);

        expect(bounds!.x + bounds!.width)
            .toBeLessThanOrEqual(viewport!.width + 1);

        const hasHorizontalOverflow =
            await page.evaluate(() =>
                document.documentElement.scrollWidth >
                window.innerWidth + 1,
            );

        expect(hasHorizontalOverflow).toBe(false);

        await expect(
            page.locator('.resource-event-compact')
                .first(),
        ).toBeVisible();
    });

    test('unavailable resources use compact labels on mobile', async ({
        page,
    }) => {
        await openSchedule(page, 8, true);

        const indicators = page.locator(
            '.resource-calendar-unavailable',
        );

        await expect(indicators).toHaveCount(8);

        for (let index = 0; index < 8; index++) {
            const indicator = indicators.nth(index);

            const compact = indicator.locator(
                '.resource-unavailable-compact',
            );

            await expect(compact).toBeVisible();

            await expect(compact).toHaveText(
                index % 2 === 0
                    ? 'C'
                    : /^[BL]$/,
            );

            await expect(
                indicator.locator(
                    '.resource-unavailable-full',
                ),
            ).toBeHidden();
        }

        await expect(
            page.locator('.resource-calendar-event'),
        ).toHaveCount(0);
    });
});
