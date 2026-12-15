import { test as setup, expect } from '@playwright/test';

import {
  ownerLogin,
  artistLogin,
  clientLogin,
  saveAuthSession,
  signIn,
  openInApp,
} from './signIn';

setup.describe.configure({
  mode: 'default',
  timeout: 60_000,
});

setup('Authenticate owner', async ({ page }) => {
  setup.skip(
    !ownerLogin.email || !ownerLogin.password,
    'Owner credentials are missing.'
  );

  await saveAuthSession(
    page,
    'owner',
    ownerLogin
  );
});

setup('Authenticate artist', async ({ page }) => {
  setup.skip(
    !artistLogin.email || !artistLogin.password,
    'Artist credentials are missing.'
  );

  await saveAuthSession(
    page,
    'artist',
    artistLogin
  );
});

setup('Authenticate client', async ({ page }) => {
  setup.skip(
    !clientLogin.email || !clientLogin.password,
    'Client credentials are missing.'
  );

  await saveAuthSession(
    page,
    'client',
    clientLogin
  );
});

// SLK-64: an artist can't use the app until the owner approves them. The real test
// artist has to be approved for the artist e2e tests, so the owner approves it here
// (same screen a real owner uses). Does nothing if it's already approved.
setup('Approve test artist', async ({ page }) => {
  setup.skip(
    !ownerLogin.email || !ownerLogin.password ||
    !artistLogin.email || !artistLogin.password,
    'Owner or artist credentials are missing.'
  );

  await signIn(page, ownerLogin);
  await openInApp(page, '/owner/artists');

  const email = artistLogin.email ?? '';
  const searched = page.waitForResponse(
    response =>
      response.url().includes('/api/v2/artists?') &&
      response.url().includes(encodeURIComponent(email)),
    { timeout: 15_000 }
  );
  await page.getByLabel('Rechercher des artistes').fill(email);
  const matches = (await (await searched).json()) as { isAuthorized?: boolean }[];

  // In CI the dev seeder links the test artist to the seeded (already approved)
  // artist, which has a different email, so there is nothing to approve here.
  if (matches.length === 0 || matches.every(match => match.isAuthorized)) {
    return;
  }

  const artist = page.locator('.owner-clients-list').getByRole('button').first();
  await expect(artist).toBeVisible({ timeout: 15_000 });
  await artist.click();

  const approve = page.getByRole('button', { name: "Autoriser l'artiste" });
  const remove = page.getByRole('button', { name: "Retirer l'autorisation" });
  await expect(approve.or(remove)).toBeVisible({ timeout: 15_000 });

  if (await approve.isVisible()) {
    await approve.click();
    await expect(remove).toBeVisible();
  }
});
