import { expect, type Page } from '@playwright/test';

/**
 * SLK-27 shared steps: on /book, pick the first service, then the first free
 * time in the next few weeks, and check the review before confirming.
 * Returns the time that was picked ("HH:mm").
 */
export async function pickServiceAndTime(page: Page): Promise<string> {
  const main = page.getByRole('main');

  await expect(
    main.getByRole('heading', { level: 1, name: 'Prendre rendez-vous' })
  ).toBeVisible();

  // Step 1: one service (more can be ticked).
  const firstService = main.getByRole('checkbox').first();
  await firstService.check();
  await expect(main.getByText(/1 service · \d+ min ·/)).toBeVisible();

  // Step 2: the timetable offers start times as buttons.
  const starts = main.getByRole('button', { name: /^Choisir le / });

  for (let week = 0; week < 4; week += 1) {
    await expect(main.getByRole('status')).toHaveCount(0, { timeout: 30_000 });
    if ((await starts.count()) > 0) {
      break;
    }
    await main.getByRole('button', { name: 'Semaine suivante' }).click();
  }

  const start = starts.first();
  const time = (await start.textContent())!.trim();
  await start.click();
  await expect(start).toHaveAttribute('aria-pressed', 'true');

  // Step 3: details and total price before confirming.
  const review = main.getByRole('region', { name: '3. Vérifiez et confirmez' });
  await expect(review.getByText(new RegExp(`^${time} – \\d{2}:\\d{2}$`))).toBeVisible();
  await expect(review.getByText('Prix total')).toBeVisible();
  await expect(review.getByText(/^\d+,\d{2}$/).last()).toBeVisible();
  await expect(review).not.toContainText('$');

  return time;
}

export async function confirmBooking(page: Page) {
  const main = page.getByRole('main');

  await main.getByRole('button', { name: 'Confirmer le rendez-vous' }).click();

  await expect(
    main.getByRole('heading', { level: 1, name: 'Votre rendez-vous est réservé' })
  ).toBeVisible({ timeout: 30_000 });
  await expect(main.getByText('Une confirmation vous a été envoyée.')).toBeVisible();
}
