import { test as setup } from '@playwright/test';

import {
  ownerLogin,
  artistLogin,
  clientLogin,
  saveAuthSession,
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