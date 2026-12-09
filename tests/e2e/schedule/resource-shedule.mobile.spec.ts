
import { test, expect, devices } from '@playwright/test';
import { artistLogin, openInApp } from '../auth/signIn';
import { signInOnMobile } from '../auth/mobileNav';

test.use({
  ...devices['iPhone 13'],
  defaultBrowserType: 'chromium',
});

test.describe('SLK-35 resource schedule mobile', () => {
  test.describe.configure({ timeout: 120_000 });

  test('signed-out users cannot access the schedule', async ({
    page,
  }) => {
    await page.goto('/artist/schedule');

    await expect(
      page.getByRole('heading', {
        name: /accès refusé|access denied/i,
      }),
    ).toBeVisible();
  });

  test('Artist can view the calendar on mobile', async ({ page }) => {
    test.skip(
      !artistLogin.email || !artistLogin.password,
      'Artist credentials are missing.',
    );

    await signInOnMobile(page, artistLogin);
    await openInApp(page, '/artist/schedule');

    await expect(
      page.locator('.resource-calendar'),
    ).toBeVisible({ timeout: 30_000 });

    await expect(
      page.locator('.resource-schedule-error'),
    ).toHaveCount(0);

    // The page itself must not overflow the viewport.
    const hasPageOverflow = await page.evaluate(() =>
      document.documentElement.scrollWidth >
      window.innerWidth + 2,
    );

    expect(hasPageOverflow).toBe(false);
  });
});
