import { test, expect, devices } from '@playwright/test';
import { hasOwnerLogin, OwnerDashboard } from '../owner/ownerDashboardFixtures';
import { ownerLogin } from '../auth/signIn';
import { signInOnMobile } from '../auth/mobileNav';
import { OwnerServicesPage } from './ownerServicesFixtures';

test.use({
  ...devices['iPhone 13'],
  defaultBrowserType: 'chromium',
});

test.describe('Owner Services on mobile', () => {
  test.skip(!hasOwnerLogin, 'Auth0 owner test credentials are not set.');
  test.describe.configure({ timeout: 90_000 });

  test('the owner opens Services from the sidebar menu and the form fits the phone', async ({
    page,
  }) => {
    await signInOnMobile(page, ownerLogin);
    const dashboard = new OwnerDashboard(page);
    await dashboard.open();
    await dashboard.sidebarToggle.click();

    const services = new OwnerServicesPage(page);
    await services.openFromSidebar(dashboard);
    await services.openForm();

    // On a phone the two name fields stack instead of sitting side by side.
    const nameFr = (await services.field(/^Nom \(français\)/).boundingBox())!;
    const nameEn = (await services.field(/^Nom \(anglais\)/).boundingBox())!;
    expect(nameEn.y).toBeGreaterThanOrEqual(nameFr.y + nameFr.height);

    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)
    ).toBe(true);
  });
});
