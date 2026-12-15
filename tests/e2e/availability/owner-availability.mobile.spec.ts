import { test, expect, devices } from '@playwright/test';
import { hasOwnerLogin, OwnerDashboard } from '../owner/ownerDashboardFixtures';
import { ownerLogin } from '../auth/signIn';
import { signInOnMobile } from '../auth/mobileNav';
import { OwnerAvailabilityPage } from './ownerAvailabilityFixtures';

test.use({
  ...devices['iPhone 13'],
  defaultBrowserType: 'chromium',
});

test.describe('Owner Availability on mobile', () => {
  test.skip(!hasOwnerLogin, 'Auth0 owner test credentials are not set.');
  test.describe.configure({ timeout: 90_000 });

  test('the owner opens Availability from the sidebar menu and the form fits the phone', async ({
    page,
  }) => {
    await signInOnMobile(page, ownerLogin);
    const dashboard = new OwnerDashboard(page);
    await dashboard.open();
    await dashboard.sidebarToggle.click();

    const availability = new OwnerAvailabilityPage(page);
    await availability.openFromSidebar(dashboard);

    // On a phone the two dates stack instead of sitting side by side.
    const start = (await availability.startDate.boundingBox())!;
    const end = (await availability.endDate.boundingBox())!;
    expect(end.y).toBeGreaterThanOrEqual(start.y + start.height);

    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)
    ).toBe(true);
  });
});
