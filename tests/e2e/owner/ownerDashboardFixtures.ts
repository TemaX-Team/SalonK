import { test as base, expect, type Locator, type Page } from '@playwright/test';
import { openInApp, ownerLogin, signIn } from '../auth/signIn';

export const ownerDashboardUrl = '/owner/dashboard';

/** True when the Owner test login (E2E_OWNER_EMAIL / E2E_OWNER_PASSWORD) is set. */
export const hasOwnerLogin = Boolean(ownerLogin.email && ownerLogin.password);

// Names come from frontend/public/locale/{fr,en}/owner.json, so they match in both languages.
const sidebarName = /^(Outils du propriétaire|Owner tools)$/;
const dashboardTitle = /^(Tableau de bord du propriétaire|Owner dashboard)$/;

/** The owner dashboard and the sidebar shared by every /owner/* page. */
export class OwnerDashboard {
  readonly page: Page;
  readonly layout: Locator;
  readonly heading: Locator;
  readonly sidebar: Locator;
  readonly sidebarToggle: Locator;

  constructor(page: Page) {
    this.page = page;
    this.layout = page.locator('.owner-layout');
    this.heading = page.getByRole('heading', { level: 1, name: dashboardTitle });
    this.sidebar = page.getByRole('navigation', { name: sidebarName });
    // Only visible on phone-sized screens (850px and below).
    this.sidebarToggle = page.getByRole('button', { name: sidebarName });
  }

  /** Opens an owner page inside the running app, so the Auth0 login is kept. */
  async open(path = ownerDashboardUrl) {
    await openInApp(this.page, path);
    await expect(this.layout).toBeVisible();
  }

  sidebarLink(name: string | RegExp): Locator {
    return this.sidebar.getByRole('link', { name });
  }
}

/**
 * `ownerDashboard` gives a test a page signed in as the Owner and already on
 * /owner/dashboard. Use this `test` instead of @playwright/test's for owner pages.
 */
export const test = base.extend<{ ownerDashboard: OwnerDashboard }>({
  ownerDashboard: async ({ page }, use) => {
    await signIn(page, ownerLogin);
    const dashboard = new OwnerDashboard(page);
    await dashboard.open();
    await use(dashboard);
  },
});

export { expect };