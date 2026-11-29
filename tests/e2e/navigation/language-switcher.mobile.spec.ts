import { test, devices } from '@playwright/test';
import { LanguageSwitcher } from '../components/LanguageSwitcher';

test.use({
  ...devices['iPhone 13']
});

test('should switch between English and French on mobile', async ({ page }) => {
  await page.goto('/');

  const languageSwitcher = new LanguageSwitcher(page);

  await languageSwitcher.expectFrench();

  await languageSwitcher.switchToEnglish();
  await languageSwitcher.expectEnglish();

  await languageSwitcher.switchToFrench();
  await languageSwitcher.expectFrench();
});