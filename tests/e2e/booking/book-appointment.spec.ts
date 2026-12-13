import { test, expect } from '@playwright/test';
import { clientLogin, openInApp, ownerLogin, signIn } from '../auth/signIn';
import { confirmBooking, pickServiceAndTime } from './bookAppointment';

// No smooth scrolling (Bootstrap's default), so clicks land where Playwright aims.
test.use({ contextOptions: { reducedMotion: 'reduce' } });

// SLK-27 Book appointment. Signed-in tests use the Auth0 client test account
// (E2E_AUTH_EMAIL / E2E_AUTH_PASSWORD) and really book an appointment in the
// test database.

test.describe('SLK-27 book appointment', () => {
  test('a signed-out visitor is invited to create an account', async ({ page }) => {
    await page.goto('/book');

    const main = page.getByRole('main');
    await expect(main.getByRole('button', { name: 'Créer un compte' })).toBeVisible();
    await expect(main.getByRole('button', { name: 'Se connecter' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Accès refusé' })).toHaveCount(0);
  });
});

test.describe('SLK-27 signed in as a client', () => {
  test.skip(
    !clientLogin.email || !clientLogin.password,
    'Auth0 test credentials are not set.'
  );
  test.describe.configure({ timeout: 120_000 });

  test('a client books an appointment and finds it in the salon schedule', async ({
    page,
  }) => {
    await signIn(page, clientLogin);
    await openInApp(page, '/book');

    const time = await pickServiceAndTime(page);
    await confirmBooking(page);

    // The appointment shows as theirs (not "unavailable") in the timetable.
    await page
      .getByRole('main')
      .getByRole('link', { name: "Le voir dans l'horaire du salon" })
      .click();
    await expect(page).toHaveURL(/\/client\/available-schedule$/);

    const mine = page
      .getByRole('main')
      .getByRole('link', { name: new RegExp(`${time} – .*Votre rendez-vous`) });
    await expect(page.getByRole('main').getByRole('status')).toHaveCount(0, {
      timeout: 30_000,
    });

    // It may be in a later week than today's.
    for (let week = 0; week < 4 && (await mine.count()) === 0; week += 1) {
      await page.getByRole('button', { name: 'Semaine suivante' }).click();
      await expect(page.getByRole('main').getByRole('status')).toHaveCount(0, {
        timeout: 30_000,
      });
    }
    await expect(mine.first()).toBeVisible();
  });

  test('a client who already has an appointment can book another', async ({
    page,
  }) => {
    await signIn(page, clientLogin);
    await openInApp(page, '/book');

    await pickServiceAndTime(page);
    await confirmBooking(page);

    await page
      .getByRole('main')
      .getByRole('button', { name: 'Prendre un autre rendez-vous' })
      .click();

    await pickServiceAndTime(page);
    await confirmBooking(page);
  });

  test('the booking page works in English', async ({ page }) => {
    await signIn(page, clientLogin);
    await openInApp(page, '/book');
    await page.getByRole('button', { name: 'EN', exact: true }).click();

    const main = page.getByRole('main');
    await expect(
      main.getByRole('heading', { level: 1, name: 'Book an appointment' })
    ).toBeVisible();
    await expect(
      main.getByRole('heading', { level: 2, name: '1. Choose your services' })
    ).toBeVisible();
  });
});

test.describe('SLK-27 signed in as the owner', () => {
  test.skip(
    !ownerLogin.email || !ownerLogin.password,
    'Auth0 owner test credentials are not set.'
  );
  test.describe.configure({ timeout: 120_000 });

  test('the owner books an appointment for a client', async ({ page }) => {
    await signIn(page, ownerLogin);
    await openInApp(page, '/book');

    const main = page.getByRole('main');
    await expect(
      main.getByRole('heading', { level: 2, name: 'Pour quel client ?' })
    ).toBeVisible();

    // Pick the first client the search finds.
    const clients = main.getByRole('list', { name: 'Clients trouvés' });
    await clients.getByRole('button').first().click();
    await expect(main.getByRole('button', { name: 'Changer de client' })).toBeVisible();

    await pickServiceAndTime(page);
    await confirmBooking(page);

    await expect(
      main.getByRole('link', { name: "Voir l'horaire du salon" })
    ).toHaveAttribute('href', '/owner/schedule');
  });
});
