import { expect, type Locator, type Page } from '@playwright/test';
import { OwnerDashboard } from '../owner/ownerDashboardFixtures';

export const ownerWaiversUrl = '/owner/waivers';

// Names come from frontend/public/locale/{fr,en}/owner.json (waiverManagement).
const listName = /^(Décharges existantes|Current waivers)$/;

/** The owner's Waivers page: add a waiver, edit it (a new version) and read its history. */
export class OwnerWaiversPage {
  readonly page: Page;
  readonly heading: Locator;
  readonly list: Locator;
  readonly addButton: Locator;

  constructor(page: Page) {
    this.page = page;
    this.heading = page.getByRole('heading', { level: 1, name: /^(Décharges|Waivers)$/ });
    this.list = page.getByRole('list', { name: listName });
    this.addButton = page.getByRole('button', { name: /^(Ajouter une décharge|Add a waiver)$/ });
  }

  async openFromSidebar(dashboard: OwnerDashboard) {
    await dashboard.sidebarLink(/^(Décharges|Waivers)$/).click();
    await expect(this.page).toHaveURL(/\/owner\/waivers$/);
    await expect(this.heading).toBeVisible();
  }

  /**
   * The waiver's current version number, read from its card ("Version 3 · …").
   * The shared Development data may have been edited, so tests never assume it.
   */
  async currentVersion(title: string): Promise<number> {
    const line = await this.card(title).getByText(/^Version \d+ ·/).textContent();
    return Number(line?.match(/^Version (\d+)/)?.[1]);
  }

  /** The card of one waiver, found by its title. */
  card(title: string): Locator {
    return this.list.getByRole('listitem').filter({
      has: this.page.getByRole('heading', { level: 3, name: title }),
    });
  }

  form(name: string): Locator {
    return this.page.getByRole('form', { name });
  }

  status(): Locator {
    return this.page.locator('.owner-waivers').getByRole('status');
  }
}

/**
 * Fakes only the POSTs (add a waiver, save a new version): it records what the
 * page sends and answers 201 with `nextVersion` as the saved version's number.
 * Nothing is saved, so the shared waivers stay the same for every test. GET
 * requests still reach the real API.
 */
export async function mockSaveWaiver(page: Page, { nextVersion = 2 } = {}) {
  const sent: { url: string; body: Record<string, unknown> }[] = [];

  await page.route(/\/api\/v1\/waivers(\/\d+\/versions)?$/, async route => {
    if (route.request().method() !== 'POST') {
      await route.continue();
      return;
    }

    const url = new URL(route.request().url()).pathname;
    const body = route.request().postDataJSON() as Record<string, unknown>;
    sent.push({ url, body });
    const version = url.match(/\/waivers\/(\d+)\/versions$/);

    await route.fulfill({
      status: 201,
      contentType: 'application/json',
      body: JSON.stringify({
        waiverId: version ? Number(version[1]) : 9001,
        active: true,
        versionNumber: version ? nextVersion : 1,
        ...body,
        createdAt: '2026-12-01T12:00:00Z',
        updatedAt: new Date().toISOString(),
      }),
    });
  });

  return sent;
}
