import { expect, type Locator, type Page } from '@playwright/test';
import { OwnerDashboard } from '../owner/ownerDashboardFixtures';

export const ownerServicesUrl = '/owner/services';

// Names come from frontend/public/locale/{fr,en}/owner.json.
const listName = /^(Services offerts|Current services)$/;
const formName = /^(Nouveau service|New service)$/;

/** The owner's Services page (OWN-SLK-73 Add service, OWN-SLK-75 Edit and deactivate). */
export class OwnerServicesPage {
  readonly page: Page;
  readonly heading: Locator;
  readonly list: Locator;
  readonly addButton: Locator;
  readonly form: Locator;

  constructor(page: Page) {
    this.page = page;
    this.heading = page.getByRole('heading', { level: 1, name: 'Services' });
    this.list = page.getByRole('list', { name: listName });
    this.addButton = page.getByRole('button', { name: /^(Ajouter un service|Add a service)$/ });
    this.form = page.getByRole('form', { name: formName });
  }

  /** Opens Services from the owner sidebar (the navbar also has a "Services" link). */
  async openFromSidebar(dashboard: OwnerDashboard) {
    await dashboard.sidebarLink('Services').click();
    await expect(this.page).toHaveURL(/\/owner\/services$/);
    await expect(this.heading).toBeVisible();
  }

  async openForm() {
    await this.addButton.click();
    await expect(this.form).toBeVisible();
  }

  field(label: RegExp): Locator {
    return this.form.getByLabel(label);
  }

  async save() {
    await this.form.getByRole('button', { name: /^(Enregistrer le service|Save service)$/ }).click();
  }

  /** The card of one service, found by its name (its heading). */
  card(name: string): Locator {
    return this.list.getByRole('listitem').filter({
      has: this.page.getByRole('heading', { name, exact: true }),
    });
  }

  /** The open Edit or Deactivate window. */
  dialog(): Locator {
    return this.page.getByRole('dialog');
  }

  /** The page's own status message (the navbar may have others). */
  status(): Locator {
    return this.page.locator('.owner-services').getByRole('status');
  }
}

export interface FakeAppointment {
  appointmentId: number;
  startTime: string;
  endTime: string;
  clientName: string;
  services: { serviceId: number; nameFr: string; nameEn: string }[];
}

/**
 * OWN-SLK-75: fakes the Owner's changes to a service (PUT /services/{id},
 * POST /services/{id}/deactivate|reactivate) and, when given, the active
 * appointments that use it. It records what the page sends and saves nothing,
 * so the shared Development data stays the same for every test. The owner's
 * list (GET /services/manage) and the catalogue still come from the real API.
 */
export async function mockServiceChanges(
  page: Page,
  { activeAppointments }: { activeAppointments?: FakeAppointment[] } = {}
) {
  const sent: { method: string; url: string; body?: Record<string, unknown> }[] = [];

  await page.route(/\/api\/v1\/services\/\d+(\/(deactivate|reactivate|active-appointments))?$/, async route => {
    const request = route.request();
    const url = new URL(request.url()).pathname;

    if (request.method() === 'GET' && url.endsWith('/active-appointments') && activeAppointments) {
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(activeAppointments) });
      return;
    }

    if (request.method() === 'POST') {
      sent.push({ method: 'POST', url });
      await route.fulfill({ status: 204 });
      return;
    }

    if (request.method() === 'PUT') {
      const body = request.postDataJSON() as Record<string, unknown>;
      sent.push({ method: 'PUT', url, body });
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          serviceId: Number(url.split('/').pop()),
          ...body,
          waivers: [],
          active: true,
        }),
      });
      return;
    }

    await route.continue();
  });

  return sent;
}

/**
 * Fakes only POST /api/v1/services: it records what the page sends and answers
 * 201 with the new service. Nothing is saved, so the shared seeded catalogue
 * (4 services, which browse-services.spec.ts counts) stays the same.
 * GET requests still reach the real API.
 */
export async function mockCreateService(page: Page) {
  const sent: Record<string, unknown>[] = [];

  await page.route(/\/api\/v1\/services$/, async route => {
    if (route.request().method() !== 'POST') {
      await route.continue();
      return;
    }

    const body = route.request().postDataJSON() as Record<string, unknown>;
    sent.push(body);

    await route.fulfill({
      status: 201,
      contentType: 'application/json',
      body: JSON.stringify({
        serviceId: 9001,
        nameFr: body.nameFr,
        nameEn: body.nameEn,
        descriptionFr: body.descriptionFr,
        descriptionEn: body.descriptionEn,
        duration: body.duration,
        price: body.price,
      }),
    });
  });

  return sent;
}
