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

  test('the mobile menu opens "Mes rendez-vous"', async ({ page }) => {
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

    // The backend answered: no error, and the list (or the empty message) shows.
    const main = page.getByRole('main');
    await expect(main.getByRole('status')).toHaveCount(0, { timeout: 30_000 });
    await expect(main.getByRole('alert')).toHaveCount(0);
    await expect(
      main
        .getByRole('list', { name: 'Mes rendez-vous' })
        .or(main.getByText("Vous n'avez aucun rendez-vous."))
    ).toBeVisible();
  });
});

test.describe('SLK-39 view available schedule', () => {
  test('the salon schedule is only for signed-in clients', async ({ page }) => {
    await page.goto('/client/available-schedule');

    await expect(
      page.getByRole('heading', { name: 'Accès refusé' })
    ).toBeVisible();
  });
});

test.describe('SLK-39 signed in as a client', () => {
  test.skip(!email || !password, 'Auth0 test credentials are not set.');
  test.describe.configure({ timeout: 90_000 });

  test('the profile menu links to the salon schedule', async ({ page }) => {
    await signInAsClient(page);

    await page.getByRole('button', { name: 'Profile menu' }).click();
    await page.getByRole('link', { name: 'Horaire du salon' }).click();

    await expect(page).toHaveURL(/\/client\/available-schedule$/);
    await expect(
      page.getByRole('heading', { name: 'Horaire du salon' })
    ).toBeVisible();
    await expect(
      page.getByRole('heading', { name: 'Accès refusé' })
    ).toHaveCount(0);
    await expect(
      page.getByRole('button', { name: /réserver|book/i })
    ).toHaveCount(0);

    // The backend answered with real slots: no error, and the week is drawn.
    const main = page.getByRole('main');
    await main.getByRole('button', { name: 'Semaine', exact: true }).click();
    await expect(main.getByRole('status')).toHaveCount(0, { timeout: 30_000 });
    await expect(main.getByRole('alert')).toHaveCount(0);
    // SLK-27: the schedule is a timetable (hours down the side, a column per day).
    await expect(main.locator('.client-timetable')).toBeVisible();
    await expect(main.getByRole('region').first()).toBeVisible();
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
