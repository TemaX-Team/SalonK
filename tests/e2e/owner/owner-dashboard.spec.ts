import { test, expect, hasOwnerLogin, ownerDashboardUrl } from './ownerDashboardFixtures';
import { clientLogin, openInApp, ownerLogin, signIn } from '../auth/signIn';

test.describe('SLK-90 owner dashboard', () => {
  test('a signed-out visitor cannot open the owner dashboard', async ({ page }) => {
    await page.goto(ownerDashboardUrl);

    await expect(page.getByRole('heading', { name: 'Accès refusé' })).toBeVisible();
    await expect(page.locator('.owner-layout')).toHaveCount(0);
  });
});

test.describe('signed in as the owner', () => {
  // Needs E2E_OWNER_EMAIL / E2E_OWNER_PASSWORD; skipped when they are not set.
  test.skip(!hasOwnerLogin, 'Auth0 owner test credentials are not set.');
  test.describe.configure({ timeout: 90_000 });

  test('the owner sees the dashboard and its sidebar', async ({ ownerDashboard }) => {
    await expect(ownerDashboard.heading).toHaveText('Tableau de bord du propriétaire');
    await expect(
      ownerDashboard.sidebarLink('Aperçu du propriétaire')
    ).toHaveAttribute('aria-current', 'page');
  });

  test('the dashboard switches to English', async ({ ownerDashboard, page }) => {
    await page.getByRole('button', { name: 'EN', exact: true }).click();

    await expect(ownerDashboard.heading).toHaveText('Owner dashboard');
    await expect(ownerDashboard.sidebarLink('Owner Overview')).toBeVisible();
  });

  test('the profile menu link opens the dashboard', async ({ page }) => {
    await signIn(page, ownerLogin);

    await page.getByRole('button', { name: 'Profile menu' }).click();
    await page.getByRole('link', { name: 'Espace propriétaire' }).click();

    await expect(page).toHaveURL(/\/owner\/dashboard$/);
    await expect(
      page.getByRole('heading', { level: 1, name: 'Tableau de bord du propriétaire' })
    ).toBeVisible();
  });
});

test.describe('signed in as a client', () => {
  test.skip(
    !clientLogin.email || !clientLogin.password,
    'Auth0 client test credentials are not set.'
  );
  test.describe.configure({ timeout: 90_000 });

  test('a client cannot open the owner dashboard', async ({ page }) => {
    await signIn(page, clientLogin);
    await openInApp(page, ownerDashboardUrl);

    await expect(page.getByRole('heading', { name: 'Accès refusé' })).toBeVisible();
    await expect(page.locator('.owner-layout')).toHaveCount(0);
  });

  
});