import { test, expect, devices } from '@playwright/test';
import type { Page } from '@playwright/test';

import {
    ownerLogin,
    clientLogin,
    artistLogin,
    signIn,
    openInApp,
} from '../auth/signIn';

import {
    signInOnMobile,
    openProfileLinkOnMobile,
} from '../auth/mobileNav';

import {
    clientsUrl,
    mockClientsApi,
} from './clientFixtures';

interface Report {
    clientReportId: string;
    reason: string;
    notes: string | null;
    createdAt: string;
}

async function mockReportsApi(page: Page) {
    const reports = new Map<string, Report[]>();

    const reasons: Record<number, string> = {
        1: 'NoShow',
        2: 'RequestedModification',
        3: 'DifficultClient',
    };

    await page.route(
        /\/api\/v[12]\/clients\/[^/]+\/reports$/,
        async route => {
            const segments = new URL(
                route.request().url(),
            ).pathname.split('/');

            const clientId = segments[segments.length - 2];
            const history = reports.get(clientId) ?? [];

            if (route.request().method() === 'POST') {
                const request = route.request().postDataJSON();

                const report: Report = {
                    clientReportId: String(history.length + 1),
                    reason: reasons[request.reason],
                    notes: request.notes,
                    createdAt: new Date().toISOString(),
                };

                history.unshift(report);
                reports.set(clientId, history);

                await route.fulfill({
                    status: 201,
                    json: report,
                });

                return;
            }

            await route.fulfill({
                status: 200,
                json: {
                    clientId,
                    totalReports: history.length,
                    reports: history,
                    isFlagged: history.length >= 3,
                    flagThreshold: 3,
                },
            });
        },
    );
}

async function selectCharlotte(page: Page) {
    await page.locator('.owner-clients-list')
        .getByRole('button', {
            name: /Charlotte Bouchard/,
        }).click();

    await expect(
        page.locator('.client-reports-section'),
    ).toBeVisible();
}

async function openReportModal(page: Page) {
    await page.getByRole('button', {
        name: /signaler le client|report client/i,
    }).click();

    const modal = page.locator('.client-report-modal');

    await expect(modal).toBeVisible();

    return modal;
}
async function verifyAutomaticFlagging(page: Page) {
    const warning = page.locator('.client-flag-warning');
    const counter = page.locator('.client-reports-counter strong');

    for (let i = 1; i <= 3; i++) {
        const modal = await openReportModal(page);

        await modal.locator('#client-report-reason')
            .selectOption('1');

        await modal.getByRole('button', {
            name: /soumettre le signalement|submit report/i,
        }).click();

        await expect(counter).toHaveText(String(i));

        if (i < 3) {
            await expect(warning).toHaveCount(0);
        }
    }

    await expect(warning).toBeVisible();
    await expect(warning).toContainText(/flagged|signalé/i);
}

test.describe('SLK-44 Desktop client reporting', () => {
    test.skip(
        !ownerLogin.email || !ownerLogin.password,
        'Auth0 owner credentials are not set.',

    );
    test('SLK-47 automatically flags the third report', async ({ page }) => {
        await verifyAutomaticFlagging(page);
    });

    test.describe.configure({
        timeout: 90_000,
    });

    test.beforeEach(async ({ page }) => {
        await mockClientsApi(page);
        await mockReportsApi(page);

        await signIn(page, ownerLogin);

        await openInApp(page, clientsUrl);

        await expect(page).toHaveURL(/\/owner\/clients$/);

        await selectCharlotte(page);
    });

    test('creates reports and updates the counter and history', async ({
                                                                           page,
                                                                       }) => {
        const counter = page.locator(
            '.client-reports-counter strong',
        );

        await expect(counter).toHaveText('0');

        let modal = await openReportModal(page);

        await expect(
            modal.getByRole('button', {
                name: /soumettre le signalement|submit report/i,
            }),
        ).toBeDisabled();

        await modal.locator('#client-report-reason')
            .selectOption('1');

        await modal.locator('#client-report-notes')
            .fill('Missed appointment.');

        await modal.getByRole('button', {
            name: /soumettre le signalement|submit report/i,
        }).click();

        await expect(modal).not.toBeVisible();
        await expect(counter).toHaveText('1');

        await expect(
            page.locator('.client-reports-list'),
        ).toContainText('Missed appointment.');

        modal = await openReportModal(page);

        await modal.locator('#client-report-reason')
            .selectOption('2');

        await modal.getByRole('button', {
            name: /soumettre le signalement|submit report/i,
        }).click();

        await expect(counter).toHaveText('2');

        await expect(
            page.locator('.client-report-card'),
        ).toHaveCount(2);

        await page.reload();

        await selectCharlotte(page);

        await expect(counter).toHaveText('2');
    });

    test('keeps reports separate between clients', async ({
                                                              page,
                                                          }) => {
        const modal = await openReportModal(page);

        await modal.locator('#client-report-reason')
            .selectOption('3');

        await modal.getByRole('button', {
            name: /soumettre le signalement|submit report/i,
        }).click();

        const counter = page.locator(
            '.client-reports-counter strong',
        );

        await expect(counter).toHaveText('1');

        await page.locator('.owner-clients-list')
            .getByRole('button', {
                name: /Emma Gagnon/,
            }).click();

        await expect(counter).toHaveText('0');

        await selectCharlotte(page);

        await expect(counter).toHaveText('1');
    });

    test('supports English and French reporting', async ({
                                                             page,
                                                         }) => {
        await page.getByRole('button', {
            name: 'EN',
            exact: true,
        }).click();

        await expect(
            page.getByRole('heading', {
                name: 'Client reports',
                exact: true,
            }),
        ).toBeVisible();

        let modal = await openReportModal(page);

        await expect(
            modal.getByRole('option', {
                name: 'No-show',
            }),
        ).toBeAttached();

        await modal.getByRole('button', {
            name: 'Cancel',
            exact: true,
        }).click();

        await page.getByRole('button', {
            name: 'FR',
            exact: true,
        }).click();

        await expect(
            page.getByRole('heading', {
                name: 'Signalements du client',
                exact: true,
            }),
        ).toBeVisible();

        modal = await openReportModal(page);

        await expect(
            modal.getByRole('option', {
                name: 'Absence au rendez-vous',
            }),
        ).toBeAttached();

        await modal.getByRole('button', {
            name: 'Annuler',
            exact: true,
        }).click();

        await expect(modal).not.toBeVisible();
    });
});

test.describe('SLK-44 Mobile client reporting', () => {
    test.use({
        viewport: devices['iPhone 13'].viewport,
        userAgent: devices['iPhone 13'].userAgent,
        deviceScaleFactor: 3,
        isMobile: true,
        hasTouch: true,
    });
    test('SLK-47 automatically flags the third report', async ({ page }) => {
        await verifyAutomaticFlagging(page);
    });

    test.skip(
        !ownerLogin.email || !ownerLogin.password,
        'Auth0 owner credentials are not set.',
    );

    test.describe.configure({
        timeout: 90_000,
    });

    test.beforeEach(async ({ page }) => {
        await mockClientsApi(page);
        await mockReportsApi(page);

        await signInOnMobile(page, ownerLogin);

        await openProfileLinkOnMobile(
            page,
            'Gestion des clients',
        );

        await selectCharlotte(page);
    });

    test('submits a report on mobile', async ({ page }) => {
        const modal = await openReportModal(page);

        await modal.locator('#client-report-reason')
            .selectOption('3');

        await modal.locator('#client-report-notes')
            .fill('Mobile test report.');

        await modal.getByRole('button', {
            name: /soumettre le signalement|submit report/i,
        }).click();

        await expect(modal).not.toBeVisible();

        await expect(
            page.locator('.client-reports-counter strong'),
        ).toHaveText('1');

        await expect(
            page.locator('.client-reports-list'),
        ).toContainText('Mobile test report.');
    });

    test('cancels reporting on mobile', async ({ page }) => {
        const modal = await openReportModal(page);

        await modal.locator('#client-report-reason')
            .selectOption('1');

        await modal.getByRole('button', {
            name: /annuler|cancel/i,
        }).click();

        await expect(modal).not.toBeVisible();

        await expect(
            page.locator('.client-reports-counter strong'),
        ).toHaveText('0');
    });
});

test.describe('SLK-44 Unauthorized access', () => {
    test('anonymous visitors cannot access reports', async ({
                                                                page,
                                                            }) => {
        await page.goto(clientsUrl);

        await expect(
            page.getByRole('heading', {
                name: /accès refusé|access denied/i,
            }),
        ).toBeVisible();

        await expect(
            page.locator('.client-reports-section'),
        ).toHaveCount(0);
    });

    test('clients cannot access reports', async ({ page }) => {
        test.skip(
            !clientLogin.email || !clientLogin.password,
            'Auth0 client credentials are not set.',
        );

        test.setTimeout(90_000);

        await signIn(page, clientLogin);
        await openInApp(page, clientsUrl);

        await expect(
            page.getByRole('heading', {
                name: /accès refusé|access denied/i,
            }),
        ).toBeVisible();

        await expect(
            page.locator('.client-reports-section'),
        ).toHaveCount(0);
    });

    test('artists cannot access reports', async ({ page }) => {
        test.skip(
            !artistLogin.email || !artistLogin.password,
            'Auth0 artist credentials are not set.',
        );

        test.setTimeout(90_000);

        await signIn(page, artistLogin);
        await openInApp(page, clientsUrl);

        await expect(
            page.getByRole('heading', {
                name: /accès refusé|access denied/i,
            }),
        ).toBeVisible();

        await expect(
            page.locator('.client-reports-section'),
        ).toHaveCount(0);
    });
});