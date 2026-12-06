import { test, expect, type Page } from '@playwright/test';

// Signed-in tests use the same Auth0 test account as
// tests/e2e/authentication/authentication.spec.ts (E2E_AUTH_EMAIL /
// E2E_AUTH_PASSWORD). They are skipped when those are not set.
const email = process.env.E2E_AUTH_EMAIL;
const password = process.env.E2E_AUTH_PASSWORD;

async function signInAsClient(page: Page) {
  await page.goto('/');
  await page
    .getByRole('button', { name: /sign\s*in|connexion|se connecter/i })
    .click();
  await page.locator('input[name="username"]').fill(email!);
  await page.locator('input[name="password"]').fill(password!);
  await page
    .getByRole('button', { name: /^continue$|^continuer$|^log in$/i })
    .click();
  await expect(page.getByRole('button', { name: 'Profile menu' })).toBeVisible({
    timeout: 30_000,
  });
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

    // The backend answered with real slots: no error, and the week has a slot table.
    const main = page.getByRole('main');
    await main.getByRole('button', { name: 'Semaine', exact: true }).click();
    await expect(main.getByRole('status')).toHaveCount(0, { timeout: 30_000 });
    await expect(main.getByRole('alert')).toHaveCount(0);
    await expect(main.getByRole('table').first()).toBeVisible();
  });
});
