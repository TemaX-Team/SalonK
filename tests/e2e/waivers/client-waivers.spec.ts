import { test, expect } from '@playwright/test';
import { clientLogin, openInApp, signIn } from '../auth/signIn';
import { pickServiceAndTime } from '../booking/bookAppointment';
import { LanguageSwitcher } from '../components/LanguageSwitcher';
import { checkAccessibility } from '../helpers/accessibility';
import { mockBooking, mockClientWaivers, mockFirstServiceNeedsWaiver, testWaiver } from './clientWaiversFixtures';

// Fill out waiver end to end: a client signs the waivers their services require
// while booking, and finds them on their profile. The waiver, signing and booking
// calls are answered in the browser (clientWaiversFixtures), so nothing is saved.

// The booking page's accessibility is checked on the waiver step only: this spec
// tests the waivers, not the rest of the booking page.
const WAIVER_STEP = 'section[aria-labelledby="book-step-waivers"]';

test.use({ contextOptions: { reducedMotion: 'reduce' } });

test.describe('Fill out waiver', () => {
  test('the API refuses to read or sign a client\'s waivers without signing in', async ({ request }) => {
    const required = await request.get('/api/v1/waivers/required?serviceIds=1');
    const list = await request.get('/api/v1/waivers/signed');
    const sign = await request.post('/api/v1/waivers/signed', {
      data: { waiverId: 1, templateVersion: 1, signature: 'Anonyme', agreed: true, language: 'fr' },
    });

    expect(required.status()).toBe(401);
    expect(list.status()).toBe(401);
    expect(sign.status()).toBe(401);
  });
});

test.describe('Fill out waiver, signed in as a client', () => {
  test.skip(!clientLogin.email || !clientLogin.password, 'Auth0 test credentials are not set.');
  test.describe.configure({ timeout: 120_000 });

  test('the client reads and signs the waiver before confirming the appointment', async ({ page }) => {
    await mockFirstServiceNeedsWaiver(page);
    const sent = await mockClientWaivers(page);
    const bookings = await mockBooking(page);
    await signIn(page, clientLogin);
    await openInApp(page, '/book');

    await pickServiceAndTime(page);
    const main = page.getByRole('main');
    const step = main.getByRole('region', { name: /Décharges à signer/ });
    const card = step.getByRole('article').filter({ has: page.getByRole('heading', { name: testWaiver.titleFr }) });
    await expect(card.getByRole('region', { name: new RegExp(testWaiver.titleFr) })).toContainText(testWaiver.bodyFr);
    await checkAccessibility(page, WAIVER_STEP);

    // Confirming before signing is refused.
    await main.getByRole('button', { name: 'Confirmer le rendez-vous' }).click();
    await expect(main.getByRole('alert')).toContainText('Signez chaque décharge');
    expect(bookings.count).toBe(0);

    // Signing with nothing filled in is refused too, and explained.
    await card.getByRole('button', { name: 'Signer' }).click();
    const agree = card.getByRole('checkbox', { name: "J'ai lu et j'accepte cette décharge" });
    await expect(agree).toHaveAttribute('aria-invalid', 'true');
    await expect(agree).toBeFocused();
    expect(sent).toHaveLength(0);
    await checkAccessibility(page, WAIVER_STEP);

    await agree.check();
    await card.getByRole('textbox', { name: /Votre nom complet/ }).fill('Client E2E');
    await card.getByRole('button', { name: 'Signer' }).click();

    await expect(card.getByRole('status')).toContainText('Signée le');
    expect(sent).toEqual([
      {
        waiverId: testWaiver.waiverId,
        templateVersion: testWaiver.versionNumber,
        signature: 'Client E2E',
        agreed: true,
        language: 'fr',
      },
    ]);

    await main.getByRole('button', { name: 'Confirmer le rendez-vous' }).click();
    await expect(main.getByRole('heading', { level: 1, name: 'Votre rendez-vous est réservé' })).toBeVisible();
    expect(bookings.count).toBe(1);
  });

  test('a waiver already signed for an earlier appointment is not asked again', async ({ page }) => {
    await mockFirstServiceNeedsWaiver(page);
    const sent = await mockClientWaivers(page, true);
    const bookings = await mockBooking(page);
    await signIn(page, clientLogin);
    await openInApp(page, '/book');

    await pickServiceAndTime(page);
    const main = page.getByRole('main');
    const step = main.getByRole('region', { name: /Décharges à signer/ });
    await expect(step.getByText(/^Signée le/)).toBeVisible();
    await expect(step.getByRole('button', { name: 'Signer' })).toHaveCount(0);

    await main.getByRole('button', { name: 'Confirmer le rendez-vous' }).click();
    await expect(main.getByRole('heading', { level: 1, name: 'Votre rendez-vous est réservé' })).toBeVisible();
    expect(sent).toHaveLength(0);
    expect(bookings.count).toBe(1);
  });

  test('the signed waiver is on the client\'s profile, in French and in English', async ({ page }) => {
    await mockClientWaivers(page, true);
    await signIn(page, clientLogin);
    await openInApp(page, '/client/profile');

    const section = page.getByRole('region', { name: 'Mes décharges' });
    const item = section.getByRole('listitem').filter({ has: page.getByRole('heading', { name: testWaiver.titleFr }) });
    await expect(item).toContainText('Version 1');
    await expect(item).toContainText(/Signée le .* par Client E2E/);
    await item.getByText('Lire la décharge').click();
    await expect(item.getByText(testWaiver.bodyFr)).toBeVisible();
    await checkAccessibility(page);

    await new LanguageSwitcher(page).switchToEnglish();
    const english = page.getByRole('region', { name: 'My waivers' });
    await expect(english.getByRole('heading', { name: testWaiver.titleEn })).toBeVisible();
  });
});
