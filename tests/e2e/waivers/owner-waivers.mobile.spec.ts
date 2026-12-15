import { test, expect, devices } from '@playwright/test';
import { hasOwnerLogin, OwnerDashboard } from '../owner/ownerDashboardFixtures';
import { ownerLogin } from '../auth/signIn';
import { signInOnMobile } from '../auth/mobileNav';
import { OwnerWaiversPage } from './ownerWaiversFixtures';

test.use({
  ...devices['iPhone 13'],
  defaultBrowserType: 'chromium',
});

test.describe('Owner Waivers on mobile', () => {
  test.skip(!hasOwnerLogin, 'Auth0 owner test credentials are not set.');
  test.describe.configure({ timeout: 90_000 });

  test('the owner opens Waivers from the sidebar menu and the form fits the phone', async ({
    page,
  }) => {
    await signInOnMobile(page, ownerLogin);
    const dashboard = new OwnerDashboard(page);
    await dashboard.open();
    await dashboard.sidebarToggle.click();

    const waivers = new OwnerWaiversPage(page);
    await waivers.openFromSidebar(dashboard);
    await waivers.addButton.click();
    const form = waivers.form('Nouvelle décharge');

    // On a phone the two title fields stack instead of sitting side by side.
    const titleFr = (await form.getByLabel(/^Titre \(français\)/).boundingBox())!;
    const titleEn = (await form.getByLabel(/^Titre \(anglais\)/).boundingBox())!;
    expect(titleEn.y).toBeGreaterThanOrEqual(titleFr.y + titleFr.height);

    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)
    ).toBe(true);
  });
});
