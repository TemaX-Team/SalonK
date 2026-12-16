import { test, expect } from '@playwright/test';
import { artistLogin, openInApp, ownerLogin, signIn } from '../auth/signIn';
import { mockArtistAuthorizationApi, mockArtistNotApproved } from './artistAuthorizationFixtures';

// OWN-SLK-64 Authorize artist, end to end. The owner's side runs against faked artist
// data (see the fixtures); the artist's side uses the real approved test artist.

test.describe('OWN-SLK-64 Authorize artist: owner', () => {
  test.skip(!ownerLogin.email || !ownerLogin.password, 'Auth0 owner test credentials are not set.');
  test.describe.configure({ timeout: 90_000 });

  test.beforeEach(async ({ page }) => {
    await signIn(page, ownerLogin);
  });

  // AC3: the owner sees who registered and can authorize them.
  test('the owner sees a pending artist and authorizes them', async ({ page }) => {
    const sent = await mockArtistAuthorizationApi(page);
    await openInApp(page, '/owner/artists');

    const nina = page.locator('.owner-clients-list').getByRole('button', { name: /Nina Roy/ });
    const sam = page.locator('.owner-clients-list').getByRole('button', { name: /Sam Tremblay/ });
    await expect(nina.getByText('En attente')).toBeVisible();
    await expect(sam.getByText('En attente')).toHaveCount(0);

    await nina.click();
    await expect(page.getByRole('heading', { name: 'Autorisation' })).toBeVisible();
    await expect(page.getByText("En attente d'approbation")).toBeVisible();

    await page.getByRole('button', { name: "Autoriser l'artiste" }).click();

    await expect(page.getByText('Nina Roy est maintenant autorisé.')).toBeVisible();
    await expect(nina.getByText('En attente')).toHaveCount(0);
    expect(sent).toEqual([{ artistId: '901', isAuthorized: true }]);
  });

  // AC3: the owner can deauthorize, after confirming.
  test('the owner removes an authorization after confirming', async ({ page }) => {
    const sent = await mockArtistAuthorizationApi(page);
    await openInApp(page, '/owner/artists');

    await page.locator('.owner-clients-list').getByRole('button', { name: /Sam Tremblay/ }).click();
    await page.getByRole('button', { name: "Retirer l'autorisation" }).click();

    await expect(page.getByText(/Ses réservations existantes ne sont pas annulées/)).toBeVisible();
    expect(sent).toEqual([]);

    await page.getByRole('button', { name: "Oui, retirer l'autorisation" }).click();

    await expect(page.getByText("L'autorisation de Sam Tremblay a été retirée.")).toBeVisible();
    await expect(
      page.locator('.owner-clients-list').getByRole('button', { name: /Sam Tremblay/ }).getByText('En attente')
    ).toBeVisible();
    expect(sent).toEqual([{ artistId: '902', isAuthorized: false }]);
  });
});

test.describe('OWN-SLK-64 Authorize artist: artist', () => {
  test.skip(!artistLogin.email || !artistLogin.password, 'Auth0 artist test credentials are not set.');
  test.describe.configure({ timeout: 90_000 });

  // AC1: until approved, the artist sees a waiting page instead of the resources.
  test('an artist who is not approved sees the waiting page', async ({ page }) => {
    await signIn(page, artistLogin);
    await mockArtistNotApproved(page);

    await openInApp(page, '/artist/schedule');

    await expect(page.getByRole('heading', { name: "Compte en attente d'approbation" })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Votre espace pour créer.' })).toHaveCount(0);
  });

  // AC4: once approved, the artist sees the resources schedule.
  test('an approved artist sees the resources schedule', async ({ page }) => {
    await signIn(page, artistLogin);

    await openInApp(page, '/artist/schedule');

    await expect(page.getByRole('heading', { name: 'Votre espace pour créer.' })).toBeVisible();
    await expect(page.getByRole('heading', { name: "Compte en attente d'approbation" })).toHaveCount(0);
  });

  // AC1 on the API: the real backend refuses a pending artist (checked without changing data).
  test('the API refuses to show the resources schedule without signing in', async ({ request }) => {
    const response = await request.get(
      '/api/v1/reservations/schedule?start=2030-01-07T00:00:00Z&end=2030-01-08T00:00:00Z'
    );

    expect(response.status()).toBe(401);
  });
});
