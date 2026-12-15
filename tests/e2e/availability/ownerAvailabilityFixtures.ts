import { expect, type Locator, type Page } from '@playwright/test';
import { OwnerDashboard } from '../owner/ownerDashboardFixtures';

export const ownerAvailabilityUrl = '/owner/availability';

// Names come from frontend/public/locale/{fr,en}/availability.json.
const title = /^(Disponibilités|Availability)$/;
const formName = /^(Bloquer des dates|Block dates)$/;
const listName = /^(Dates bloquées|Blocked dates)$/;

/** The owner's Availability page (OWN-SLK-34 Manage appointment availability). */
export class OwnerAvailabilityPage {
  readonly page: Page;
  readonly heading: Locator;
  readonly form: Locator;
  readonly list: Locator;
  readonly startDate: Locator;
  readonly endDate: Locator;
  readonly reason: Locator;
  readonly blockButton: Locator;
  readonly status: Locator;

  constructor(page: Page) {
    this.page = page;
    this.heading = page.getByRole('heading', { level: 1, name: title });
    this.form = page.getByRole('form', { name: formName });
    this.list = page.getByRole('list', { name: listName });
    this.startDate = this.form.getByLabel(/^(Date de début|Start date)/);
    this.endDate = this.form.getByLabel(/^(Date de fin|End date)/);
    this.reason = this.form.getByLabel(/^(Raison|Reason)/);
    this.blockButton = this.form.getByRole('button', { name: /^(Bloquer ces dates|Block these dates)$/ });
    this.status = page.locator('.owner-availability').getByRole('status');
  }

  async openFromSidebar(dashboard: OwnerDashboard) {
    await dashboard.sidebarLink(title).click();
    await expect(this.page).toHaveURL(/\/owner\/availability$/);
    await expect(this.heading).toBeVisible();
  }

  /** The list item for a period, found by its remove button's label. */
  removeButton(dates: string): Locator {
    return this.list.getByRole('button', { name: `Retirer le blocage : ${dates}` });
  }
}

/** "mardi 4 mars 2031", like the page shows a YYYY-MM-DD date in French. */
export function frenchDate(isoDate: string): string {
  const [year, month, day] = isoDate.split('-').map(Number);
  return new Intl.DateTimeFormat('fr-CA', {
    timeZone: 'UTC',
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(new Date(Date.UTC(year, month - 1, day)));
}

/**
 * A far-future date that another run is unlikely to have blocked, so tests
 * that really save to the shared Development database do not collide.
 */
export function unusedFutureDate(): string {
  const offsetDays = Math.floor(Math.random() * 3000);
  return new Date(Date.UTC(2040, 0, 1) + offsetDays * 86_400_000).toISOString().slice(0, 10);
}

/**
 * Fakes only POST /api/v1/blocked-periods: the first request answers 409 with
 * one appointment in the period, the confirmed one answers 201. Nothing is saved.
 */
export async function mockOverlapThenCreate(page: Page, startDate: string) {
  const sent: Record<string, unknown>[] = [];

  await page.route(/\/api\/v1\/blocked-periods$/, async route => {
    if (route.request().method() !== 'POST') {
      await route.continue();
      return;
    }

    const body = route.request().postDataJSON() as Record<string, unknown>;
    sent.push(body);
    const appointment = {
      appointmentId: '9001',
      clientName: 'Maria Test',
      serviceNamesFr: ['Maquillage'],
      serviceNamesEn: ['Makeup'],
      startTime: `${startDate}T15:00:00Z`,
      endTime: `${startDate}T16:00:00Z`,
      status: 'Booked',
    };

    await route.fulfill(
      body.confirmOverlap
        ? {
            status: 201,
            contentType: 'application/json',
            body: JSON.stringify({
              blockedPeriodId: 9001,
              startDate,
              endDate: startDate,
              reason: null,
              overlappingAppointments: [appointment],
            }),
          }
        : {
            status: 409,
            contentType: 'application/json',
            body: JSON.stringify({ code: 'APPOINTMENTS_OVERLAP', overlappingAppointments: [appointment] }),
          }
    );
  });

  return sent;
}
