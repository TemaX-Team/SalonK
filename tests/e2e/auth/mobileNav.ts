import { expect, type Page } from '@playwright/test';

/**
 * Phone-sized navbar helpers: under 850px the sign-in button and the profile
 * menu are behind the hamburger menu, so tap it first.
 */
export async function openMobileMenu(page: Page) {
  await page.getByRole('button', { name: 'Open navigation menu' }).click();
  await expect(
    page.getByRole('button', { name: 'Close navigation menu' })
  ).toHaveAttribute('aria-expanded', 'true');
}

/** Signs in through Auth0 on a phone-sized screen. */
export async function signInOnMobile(
  page: Page,
  login: { email?: string; password?: string }
) {
  await page.goto('/');
  await openMobileMenu(page);
  await page
    .getByRole('button', { name: /sign\s*in|connexion|se connecter/i })
    .click();
  await page.locator('input[name="username"]').fill(login.email!);
  await page.locator('input[name="password"]').fill(login.password!);
  await page
    .getByRole('button', { name: /^continue$|^continuer$|^log in$/i })
    .click();
  await expect(
  page.getByRole('button', { name: 'Open navigation menu' })
    ).toBeVisible({ timeout: 30_000 });

    await openMobileMenu(page);

    await expect(
      page.locator('.mobile-role-links')
        .getByRole('button', { name: /signout|sign out|déconnexion/i })
    ).toBeVisible({ timeout: 30_000 });

    await page.getByRole('button', {
      name: 'Close navigation menu',
    }).click();
}

export async function openProfileLinkOnMobile(
  page: Page,
  linkName: string
) {
  await openMobileMenu(page);

  const mobileLinks = page.locator('.mobile-role-links');

  await expect(mobileLinks).toBeVisible({
    timeout: 10000,
  });

  const link = mobileLinks.getByRole('link', {
    name: linkName,
    exact: true,
  });

  await expect(link).toBeVisible({
    timeout: 10000,
  });

  await link.click();
}
