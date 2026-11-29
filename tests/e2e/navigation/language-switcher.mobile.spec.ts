import { test, devices } from '@playwright/test';
import { LanguageSwitcher } from '../components/LanguageSwitcher';

test.use({
  ...devices['iPhone 13']
});

test('should switch between English and French on mobile', async ({ page }) => {
  await page.goto('/');

  const languageSwitcher = new LanguageSwitcher(page);

  // Open the hamburger menu
  await languageSwitcher.openMobileMenu();

  // Verify the default language
  await languageSwitcher.expectFrench();

  // Switch to English
  await languageSwitcher.switchToEnglish();
  await languageSwitcher.expectEnglish();

  // Switch back to French
  await languageSwitcher.switchToFrench();
  await languageSwitcher.expectFrench();

  // Close the hamburger menu
  await languageSwitcher.closeMobileMenu();
});