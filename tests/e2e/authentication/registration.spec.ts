
import { test, expect, type Page } from '@playwright/test';
import {
  artistLogin,
  ownerLogin,
  clientLogin,
  signIn,
  openInApp,
} from '../auth/signIn';

const accounts = [
  {
    label: 'Client - Maria',
    login: clientLogin,
    allowedRoute: '/client/schedule',
    allowedSelector: 'main',
    deniedRoute: '/artist/schedule',
  },
  {
    label: 'Artist - Cam',
    login: artistLogin,
    allowedRoute: '/artist/schedule',
    allowedSelector: '.resource-schedule',
    deniedRoute: '/owner/schedule',
  },
  {
    label: 'Owner - Glitter',
    login: ownerLogin,
    allowedRoute: '/owner/schedule',
    allowedSelector: '.owner-schedule',
    deniedRoute: null,
  },
];

async function expectAccess(
  page: Page,
  route: string,
  selector: string,
) {
  await openInApp(page, route);

  await expect(page).toHaveURL(route);

  await expect(
    page.locator(selector),
  ).toBeVisible({ timeout: 30_000 });

  await expect(
    page.getByRole('heading', {
      name: /accès refusé|access denied/i,
    }),
  ).toHaveCount(0);
}

async function expectDenied(page: Page, route: string) {
  await openInApp(page, route);

  await expect(
    page.getByRole('heading', {
      name: /accès refusé|access denied/i,
    }),
  ).toBeVisible({ timeout: 30_000 });
}

for (const account of accounts) {
  test.describe(`${account.label} role access`, () => {
    test.skip(
      !account.login.email || !account.login.password,
      `${account.label} credentials are missing.`,
    );

    test.describe.configure({ timeout: 120_000 });

    test.beforeEach(async ({ page }) => {
      await signIn(page, account.login);
    });

    test('can access the correct schedule', async ({ page }) => {
      await expectAccess(
        page,
        account.allowedRoute,
        account.allowedSelector,
      );
    });

    test('retains access after refresh', async ({ page }) => {
      await expectAccess(
        page,
        account.allowedRoute,
        account.allowedSelector,
      );

      await page.reload();

      await expect(
        page.locator(account.allowedSelector),
      ).toBeVisible({ timeout: 30_000 });
    });

    test('cannot access unauthorized schedules', async ({ page }) => {
      if (account.deniedRoute) {
        await expectDenied(page, account.deniedRoute);
      } else {
        // Owner is permitted to see both schedules.
        await expectAccess(
          page,
          '/artist/schedule',
          '.resource-schedule',
        );
      }
    });
  });
}
