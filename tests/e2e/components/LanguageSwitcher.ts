import { Page, expect } from '@playwright/test';

export class LanguageSwitcher {
  constructor(private page: Page) {}

  async openMobileMenu() {
    await this.page
      .getByRole('button', { name: 'Open navigation menu' })
      .click();

    await expect(
      this.page.getByRole('button', {
        name: 'Close navigation menu'
      })
    ).toHaveAttribute('aria-expanded', 'true');
  }

  async closeMobileMenu() {
    await this.page
      .getByRole('button', { name: 'Close navigation menu' })
      .click();

    await expect(
      this.page.getByRole('button', {
        name: 'Open navigation menu'
      })
    ).toHaveAttribute('aria-expanded', 'false');
  }

  async switchToEnglish() {
    await this.page
      .getByRole('button', { name: 'EN', exact: true })
      .click();
  }

  async switchToFrench() {
    await this.page
      .getByRole('button', { name: 'FR', exact: true })
      .click();
  }

  async expectEnglish() {
    await expect(
      this.page.getByRole('link', { name: 'Home', exact: true })
    ).toBeVisible();
  }

  async expectFrench() {
    await expect(
      this.page.getByRole('link', { name: 'Accueil', exact: true })
    ).toBeVisible();
  }
}