import { test, expect, devices } from '@playwright/test';
import { clientLogin } from './signIn';
import { openProfileLinkOnMobile, signInOnMobile } from './mobileNav';

// SLK-39 view available schedule on a phone (same pattern as
// owner-schedule.mobile.spec.ts).
test.use({
  ...devices['iPhone 13'],
  defaultBrowserType: 'chromium',
});

test.describe('SLK-39 view available schedule on mobile', () => {
  test('the salon schedule is only for signed-in clients', async ({ page }) => {
    await page.goto('/client/available-schedule');

    await expect(
      page.getByRole('heading', { name: 'Accès refusé' })
    ).toBeVisible();
  });
});

test.describe('SLK-39 signed in as a client on mobile', () => {
  test.skip(
    !clientLogin.email || !clientLogin.password,
    'Auth0 test credentials are not set.'
  );
  test.describe.configure({ timeout: 90_000 });

  test('the salon schedule shows real slots on a phone', async ({ page }) => {
    await signInOnMobile(page, clientLogin);
    await openProfileLinkOnMobile(page, 'Horaire du salon');

    await expect(page).toHaveURL(/\/client\/available-schedule$/);
    const main = page.getByRole('main');
    await expect(
      main.getByRole('heading', { name: 'Horaire du salon' })
    ).toBeVisible();

    // Browse only: no booking from this page.
    await expect(
      page.getByRole('button', { name: /réserver|book/i })
    ).toHaveCount(0);

    // The week view loads real slots from the backend.
    await main.getByRole('button', { name: 'Semaine', exact: true }).click();
    await expect(main.getByRole('status')).toHaveCount(0, { timeout: 30_000 });
    await expect(main.getByRole('alert')).toHaveCount(0);
    // SLK-27: the schedule is a timetable (hours down the side, a column per day).
    await expect(main.locator('.client-timetable')).toBeVisible();
    await expect(main.getByRole('region').first()).toBeVisible();

    // The day/week toolbar stays usable on a phone screen.
    await expect(
      main.getByRole('button', { name: 'Jour', exact: true })
    ).toBeVisible();
  });
});
