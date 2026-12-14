
import { test, expect, devices } from '@playwright/test';

import { artistLogin } from '../auth/signIn';

import {
  signInOnMobile,
  openMobileMenu,
} from '../auth/mobileNav';

test.use({
  ...devices['iPhone 13'],
  defaultBrowserType: 'chromium',
});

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

test.describe('View reservation details on mobile', () => {
  test.describe.configure({
    timeout: 120_000,
  });

  test('Artist can access and view reservation details on mobile', async ({
    page,
  }) => {
    test.skip(
      !artistLogin.email || !artistLogin.password,
      'Artist credentials are missing.',
    );

    await signInOnMobile(page, artistLogin);

    await openMobileMenu(page);

    const scheduleLink = page.getByRole('link', {
      name: /resource schedule|horaire des ressources/i,
    });

    await expect(scheduleLink).toBeVisible();

    await scheduleLink.click();

    await expect(page).toHaveURL(
      /\/artist\/schedule$/,
    );

    await page
      .locator('.resource-schedule input[type="date"]')
      .fill(nextTuesday());

    await page.getByRole('button', {
      name: /^(day|jour)$/i,
    }).click();

    const reservation = page
      .locator('button.resource-calendar-event--mine')
      .first();

    await expect(reservation).toBeVisible({
      timeout: 30_000,
    });

    await reservation.tap();

    const modal = page.getByRole('dialog', {
      name: /reservation details|détails de la réservation/i,
    });

    await expect(modal).toBeVisible();

    await expect(
      modal.locator('.reservation-details-content'),
    ).toBeVisible();

    // Check that the modal fits within the phone viewport.
    const fitsViewport = await modal
      .locator('.modal-dialog')
      .evaluate(element => {
        const bounds = element.getBoundingClientRect();

        return (
          bounds.left >= -1 &&
          bounds.right <= window.innerWidth + 1
        );
      });

    expect(fitsViewport).toBe(true);

    await modal
      .locator('.modal-footer')
      .getByRole('button', {
        name: /close|fermer/i,
      })
      .tap();

    await expect(modal).toHaveCount(0);

    await expect(
      page.locator('.resource-calendar'),
    ).toBeVisible();
  });
});
