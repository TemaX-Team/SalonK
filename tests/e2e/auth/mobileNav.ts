
import { expect, type Page } from '@playwright/test';
import { signIn } from './signIn';

/**
 * Opens the mobile navigation menu.
 */
export async function openMobileMenu(page: Page) {
  const menu = page.getByRole('button', {
    name: 'Open navigation menu',
  });

  if (await menu.isVisible()) {
    await menu.click();
  }

  await expect(
    page.getByRole('button', {
      name: 'Close navigation menu',
    })
  ).toHaveAttribute('aria-expanded', 'true');
}

/**
 * Reuses the same Auth0 session helper
 * used by desktop tests.
 */
export async function signInOnMobile(
  page: Page,
  login: {
    email?: string;
    password?: string;
  }
) {
  await signIn(page, login);

  await openMobileMenu(page);

  await expect(
    page.locator('.mobile-role-links')
      .getByRole('button', {
        name: /signout|sign out|déconnexion|se déconnecter/i,
      })
  ).toBeVisible();

  await page.getByRole('button', {
    name: 'Close navigation menu',
  }).click();
}

/**
 * Opens an authenticated link from
 * the mobile navigation menu.
 */
export async function openProfileLinkOnMobile(
  page: Page,
  linkName: string
) {
  await openMobileMenu(page);

  const mobileLinks = page.locator(
    '.mobile-role-links'
  );

  await expect(mobileLinks).toBeVisible();

  const link = mobileLinks.getByRole('link', {
    name: linkName,
    exact: true,
  });

  await expect(link).toBeVisible();

  await link.click();
}
