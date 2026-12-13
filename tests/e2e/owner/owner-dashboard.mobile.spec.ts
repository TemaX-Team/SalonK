import { test, expect, devices } from '@playwright/test';
import { hasOwnerLogin, OwnerDashboard } from './ownerDashboardFixtures';
import { ownerLogin } from '../auth/signIn';
import { signInOnMobile } from '../auth/mobileNav';

test.use({
  ...devices['iPhone 13'],
  defaultBrowserType: 'chromium',
});

test.describe('Owner dashboard on mobile', () => {
  test.skip(!hasOwnerLogin, 'Auth0 owner test credentials are not set.');
  test.describe.configure({ timeout: 90_000 });

  test('the sidebar opens from the "Owner tools" button', async ({ page }) => {
    await signInOnMobile(page, ownerLogin);
    const dashboard = new OwnerDashboard(page);
    await dashboard.open();

    await expect(dashboard.sidebarToggle).toHaveAttribute('aria-expanded', 'false');
    await expect(dashboard.sidebar).toBeHidden();

    await dashboard.sidebarToggle.click();

    await expect(dashboard.sidebarToggle).toHaveAttribute('aria-expanded', 'true');
    await expect(dashboard.sidebarLink('Aperçu du propriétaire')).toBeVisible();
  });
});