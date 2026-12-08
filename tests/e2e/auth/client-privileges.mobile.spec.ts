import { test, expect, devices } from '@playwright/test';
import { clientLogin, openInApp } from './signIn';
import { openProfileLinkOnMobile, signInOnMobile } from './mobileNav';

// SLK-65 client privileges on a phone (same pattern as
// owner-schedule.mobile.spec.ts).
test.use({
  ...devices['iPhone 13'],
  defaultBrowserType: 'chromium',
});

test.describe('SLK-65 client privileges on mobile', () => {
  test('a signed-out visitor sees the access-denied page', async ({ page }) => {
    await page.goto('/client/schedule');

    await expect(
      page.getByRole('heading', { name: 'Accès refusé' })
    ).toBeVisible();
    await expect(
      page.getByText('Veuillez vous connecter pour accéder à cette page.')
    ).toBeVisible();
  });

  test('a signed-out visitor cannot open the owner schedule', async ({
    page,
  }) => {
    await page.goto('/owner/schedule');

    await expect(
      page.getByRole('heading', { name: 'Accès refusé' })
    ).toBeVisible();
    await expect(page.locator('.owner-schedule')).toHaveCount(0);
  });
});

test.describe('SLK-65 signed in as a client on mobile', () => {
  test.skip(
    !clientLogin.email || !clientLogin.password,
    'Auth0 test credentials are not set.'
  );
  test.describe.configure({ timeout: 90_000 });

  test('the profile menu opens "Mes rendez-vous"', async ({ page }) => {
    await signInOnMobile(page, clientLogin);
    await openProfileLinkOnMobile(page, 'Mes rendez-vous');

    await expect(page).toHaveURL(/\/client\/schedule$/);
    const main = page.getByRole('main');
    await expect(
      main.getByRole('heading', { name: 'Mes rendez-vous' })
    ).toBeVisible();
    await expect(main.getByRole('status')).toHaveCount(0, { timeout: 30_000 });
    await expect(main.getByRole('alert')).toHaveCount(0);
    await expect(
      main
        .getByRole('list', { name: 'Mes rendez-vous' })
        .or(main.getByText("Vous n'avez aucun rendez-vous."))
    ).toBeVisible();
  });

  test('a client cannot open the owner schedule', async ({ page }) => {
    await signInOnMobile(page, clientLogin);
    await openInApp(page, '/owner/schedule');

    await expect(
      page.getByRole('heading', { name: 'Accès refusé' })
    ).toBeVisible();
    await expect(page.locator('.owner-schedule')).toHaveCount(0);
  });
});
