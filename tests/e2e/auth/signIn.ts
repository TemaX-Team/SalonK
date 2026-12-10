import { expect, type Page } from '@playwright/test';

/** Test logins (Auth0). Tests that need one are skipped when it is not set. */
export const clientLogin = {
  email: process.env.E2E_AUTH_EMAIL,
  password: process.env.E2E_AUTH_PASSWORD,
};

export const ownerLogin = {
  email: process.env.E2E_OWNER_EMAIL,
  password: process.env.E2E_OWNER_PASSWORD,
};
export const artistLogin = {
  email: process.env.E2E_ARTIST_EMAIL,
  password: process.env.E2E_ARTIST_PASSWORD,
};

/** Signs in through the Auth0 login page and waits for the profile menu. */
export async function signIn(
  page: Page,
  login: { email?: string; password?: string }
) {
  await page.goto('/');
  await page
    .getByRole('button', { name: /sign\s*in|connexion|se connecter/i })
    .click();
  await page.locator('input[name="username"]').fill(login.email!);
  await page.locator('input[name="password"]').fill(login.password!);
  await page
    .getByRole('button', { name: /^continue$|^continuer$|^log in$/i })
    .click();
  await expect(page.getByRole('button', { name: 'Profile menu' })).toBeVisible({
    timeout: 30_000,
  });
}

/**
 * Opens a page inside the running app (no full reload), so the Auth0 login
 * kept in memory stays signed in.
 */
export async function openInApp(page: Page, url: string) {
  await page.evaluate(path => {
    window.history.pushState({}, '', path);
    window.dispatchEvent(new PopStateEvent('popstate'));
  }, url);
}
