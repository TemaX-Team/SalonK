import { test, expect, type Page } from '@playwright/test';
import { clientLogin, openInApp, signIn } from './signIn';

// Signed-in tests use the Auth0 client test account (E2E_AUTH_EMAIL /
// E2E_AUTH_PASSWORD). They are skipped when those are not set.
const email = clientLogin.email;
const password = clientLogin.password;

async function signInAsClient(page: Page) {
  await signIn(page, clientLogin);
}

test.describe('SLK-65 client privileges', () => {
  test('a signed-out visitor sees a localized access-denied page', async ({
    page,
  }) => {
    await page.goto('/client/schedule');

    await expect(
      page.getByRole('heading', { name: 'Accès refusé' })
    ).toBeVisible();
    await expect(
      page.getByText('Veuillez vous connecter pour accéder à cette page.')
    ).toBeVisible();

    await page.getByRole('button', { name: 'EN', exact: true }).click();

    await expect(
      page.getByRole('heading', { name: 'Access denied' })
    ).toBeVisible();
    await expect(
      page.getByText('Please sign in to view this page.')
    ).toBeVisible();
  });
});

test.describe('owner pages', () => {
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

test.describe('signed in as a client', () => {
  test.skip(!email || !password, 'Auth0 test credentials are not set.');
  test.describe.configure({ timeout: 90_000 });

  test('the profile menu links to "Mes rendez-vous"', async ({ page }) => {
    await signInAsClient(page);

    await page.getByRole('button', { name: 'Profile menu' }).click();
    await page.getByRole('link', { name: 'Mes rendez-vous' }).click();

    await expect(page).toHaveURL(/\/client\/schedule$/);
    await expect(
      page.getByRole('heading', { name: 'Mes rendez-vous' })
    ).toBeVisible();
    await expect(
      page.getByRole('heading', { name: 'Accès refusé' })
    ).toHaveCount(0);
  });

  test('a client cannot open the owner schedule', async ({ page }) => {
    await signInAsClient(page);
    await openInApp(page, '/owner/schedule');

    await expect(
      page.getByRole('heading', { name: 'Accès refusé' })
    ).toBeVisible();
    await expect(page.locator('.owner-schedule')).toHaveCount(0);
  });
});
