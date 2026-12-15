
import { test, expect, type Page } from '@playwright/test';

import {
  artistLogin,
  clientLogin,
  signIn,
  openInApp,
} from '../auth/signIn';

const scheduleUrl = '/artist/schedule';

const detailsApi =
  /\/api\/v1\/reservations\/\d+$/;

function nextTuesday(): string {
  const today = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Toronto',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());

  const date = new Date(`${today}T12:00:00Z`);

  const days = (2 - date.getUTCDay() + 7) % 7;

  date.setUTCDate(date.getUTCDate() + days);

  return date.toISOString().slice(0, 10);
}

async function selectReservationDate(page: Page) {
  await page
    .locator('.resource-schedule input[type="date"]')
    .fill(nextTuesday());

  await expect(
    page.locator('button.resource-calendar-event--mine').first(),
  ).toBeVisible({
    timeout: 30_000,
  });
}

test.describe('View reservation details', () => {
  test.describe.configure({
    timeout: 120_000,
  });

  test('Artist can open and close their reservation details', async ({
    page,
  }) => {
    test.skip(
      !artistLogin.email || !artistLogin.password,
      'Artist credentials are missing.',
    );

    await signIn(page, artistLogin);

    const scheduleLink = page.getByRole('link', {
      name: /resource schedule|horaire des ressources/i,
    });

    await expect(scheduleLink).toBeVisible();

    await scheduleLink.click();

    await expect(page).toHaveURL(
      /\/artist\/schedule$/,
    );

    await selectReservationDate(page);

    const reservation = page
      .locator('button.resource-calendar-event--mine')
      .first();

    const responsePromise = page.waitForResponse(
      response =>
        detailsApi.test(response.url()) &&
        response.request().method() === 'GET',
      { timeout: 10_000 }
    );

    await reservation.click();

    const response = await responsePromise;

    expect(response.status()).toBe(200);

    const details = await response.json();

    const modal = page.getByRole('dialog', {
      name: /reservation details|détails de la réservation/i,
    });

    await expect(modal).toBeVisible();

    await expect(
      modal.getByText(`#${details.reservationId}`, {
        exact: true,
      }),
    ).toBeVisible();

    await modal
      .locator('.modal-footer')
      .getByRole('button', {
        name: /close|fermer/i,
      })
      .click();

    await expect(modal).toHaveCount(0);

    // Other artists' reservations must remain non-interactive.
    await expect(
      page.locator(
        'button.resource-calendar-event:not(.resource-calendar-event--mine)',
      ),
    ).toHaveCount(0);
  });

  test('Client cannot access the resource schedule', async ({
    page,
  }) => {
    test.skip(
      !clientLogin.email || !clientLogin.password,
      'Client credentials are missing.',
    );

    await signIn(page, clientLogin);

    await expect(
      page.getByRole('link', {
        name: /resource schedule|horaire des ressources/i,
      }),
    ).toHaveCount(0);

    await openInApp(page, scheduleUrl);

    await expect(
      page.getByRole('heading', {
        name: /accès refusé|access denied/i,
      }),
    ).toBeVisible();

    await expect(
      page.locator('.resource-calendar'),
    ).toHaveCount(0);
  });

  test('Anonymous visitor cannot access reservations', async ({
    page,
  }) => {
    await page.goto('/');

    await expect(
      page.getByRole('link', {
        name: /resource schedule|horaire des ressources/i,
      }),
    ).toHaveCount(0);

    await page.goto(scheduleUrl);

    await expect(
      page.getByRole('heading', {
        name: /accès refusé|access denied/i,
      }),
    ).toBeVisible();

    await expect(
      page.locator('.resource-calendar'),
    ).toHaveCount(0);
  });
});
