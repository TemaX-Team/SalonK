import { test } from '@playwright/test';
import { LanguageSwitcher } from '../components/LanguageSwitcher';

test('should switch between English and French', async ({ page }) => {
  await page.goto('/');

  const languageSwitcher = new LanguageSwitcher(page);

  await languageSwitcher.expectFrench();

  await languageSwitcher.switchToEnglish();
  await languageSwitcher.expectEnglish();

  await languageSwitcher.switchToFrench();
  await languageSwitcher.expectFrench();
});