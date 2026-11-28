import { Page, expect } from '@playwright/test';

export class LanguageSwitcher {
  constructor(private page: Page) {}

  async switchToEnglish() {
    await this.page.getByRole('button', { name: 'EN' }).click();
  }

  async switchToFrench() {
    await this.page.getByRole('button', { name: 'FR' }).click();
  }

  async expectEnglish() {
    await expect(
      this.page.getByRole('link', { name: 'Home' })
    ).toBeVisible();
  }

  async expectFrench() {
    await expect(
      this.page.getByRole('link', { name: 'Accueil' })
    ).toBeVisible();
  }
}