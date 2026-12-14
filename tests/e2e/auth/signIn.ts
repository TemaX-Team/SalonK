import { expect, type Page } from '@playwright/test';
import {
  existsSync,
  readFileSync,
  mkdirSync,
} from 'node:fs';
import { resolve, dirname } from 'node:path';

export const clientLogin = {
  email: process.env.E2E_AUTH_EMAIL,
  password: process.env.E2E_AUTH_PASSWORD,
};

export const ownerLogin = {
  email: process.env.E2E_OWNER_EMAIL,
  password: process.env.E2E_OWNER_PASSWORD,
};

export const artistLogin = {
  email: process.env.E2E_ARTIST_EMAIL,
  password: process.env.E2E_ARTIST_PASSWORD,
};

const LOGIN_TIMEOUT = 12_000;
const SESSION_TIMEOUT = 8_000;
const ACTION_TIMEOUT = 5_000;

type Login = {
  email?: string;
  password?: string;
};

type Role = 'owner' | 'artist' | 'client';

export const authDirectory = resolve(
  __dirname,
  '../../playwright/.auth'
);

export function getAuthFile(role: Role): string {
  return resolve(authDirectory, `${role}.json`);
}

function getRole(login: Login): Role {
  if (!login.email) {
    throw new Error('Missing E2E email.');
  }

  if (login.email === ownerLogin.email) {
    return 'owner';
  }

  if (login.email === artistLogin.email) {
    return 'artist';
  }

  if (login.email === clientLogin.email) {
    return 'client';
  }

  throw new Error('Unknown E2E login account.');
}

function profileMenu(page: Page) {
  return page.getByRole('button', {
    name: 'Profile menu',
  });
}

function signInButton(page: Page) {
  return page.getByRole('button', {
    name: /sign\s*in|connexion|se connecter/i,
  });
}

function authError(page: Page) {
  return page.getByText(
    /too many login attempts|too many requests|access denied|wrong email or password|invalid email or password|your account has been blocked/i
  ).first();
}

async function checkAuthError(page: Page) {
  if (await authError(page).isVisible()) {
    const message = await authError(page).innerText();

    throw new Error(`[Auth0] ${message}`);
  }
}

/**
 * Performs a fresh Auth0 login only when needed.
 */
export async function signInFresh(
  page: Page,
  login: Login
) {
  if (!login.email || !login.password) {
    throw new Error('Missing E2E credentials.');
  }

  await page.context().clearCookies();

  await page.goto('/', {
    timeout: LOGIN_TIMEOUT,
  });

  await signInButton(page).click({
    timeout: ACTION_TIMEOUT,
  });

  const username = page.locator(
    'input[name="username"]'
  );

  try {
    await expect(
      username
        .or(profileMenu(page))
        .or(authError(page))
        .first()
    ).toBeVisible({
      timeout: LOGIN_TIMEOUT,
    });

    await checkAuthError(page);

    if (await profileMenu(page).isVisible()) {
      return;
    }

    await username.fill(login.email, {
      timeout: ACTION_TIMEOUT,
    });

    await page
      .locator('input[name="password"]')
      .fill(login.password, {
        timeout: ACTION_TIMEOUT,
      });

    await page
      .getByRole('button', {
        name: /^continue$|^continuer$|^log in$/i,
      })
      .click({
        timeout: ACTION_TIMEOUT,
      });

    await expect(
      profileMenu(page).or(authError(page)).first()
    ).toBeVisible({
      timeout: LOGIN_TIMEOUT,
    });

    await checkAuthError(page);

    await expect(profileMenu(page)).toBeVisible({
      timeout: ACTION_TIMEOUT,
    });
  } catch (error) {
    await checkAuthError(page);

    throw new Error(
      `[Auth] Fresh login failed for ${getRole(login)}. ` +
      `Page: ${new URL(page.url()).hostname}`,
      { cause: error }
    );
  }
}

/**
 * Attempts to restore an existing session.
 */
async function restoreSession(
  page: Page,
  role: Role
): Promise<boolean> {
  const authFile = getAuthFile(role);

  if (!existsSync(authFile)) {
    return false;
  }

  try {
    const state = JSON.parse(
      readFileSync(authFile, 'utf8')
    );

    await page.context().clearCookies();

    await page.context().addCookies(state.cookies);

    await page.goto('/', {
      timeout: LOGIN_TIMEOUT,
    });

    // First allow Auth0 to restore authentication silently.
    try {
      await profileMenu(page).waitFor({
        state: 'visible',
        timeout: 3_000,
      });

      console.log(`[Auth] Reused ${role} session.`);

      return true;
    } catch {
      // Try the existing Auth0 SSO session instead.
    }

    await signInButton(page).click({
      timeout: ACTION_TIMEOUT,
    });

    const username = page.locator(
      'input[name="username"]'
    );

    await expect(
      profileMenu(page)
        .or(username)
        .or(authError(page))
        .first()
    ).toBeVisible({
      timeout: SESSION_TIMEOUT,
    });

    if (await profileMenu(page).isVisible()) {
      console.log(
        `[Auth] Reused ${role} SSO session.`
      );

      return true;
    }

    return false;
  } catch {
    console.warn(
      `[Auth] Could not restore ${role} session.`
    );

    return false;
  }
}

/**
 * Saves authentication state to disk.
 */
async function persistSession(
  page: Page,
  role: Role
) {
  const authFile = getAuthFile(role);

  mkdirSync(dirname(authFile), {
    recursive: true,
  });

  await page.context().storageState({
    path: authFile,
  });
}

/**
 * Setup only:
 * Reuses a valid session or creates a new one.
 */
export async function saveAuthSession(
  page: Page,
  role: Role,
  login: Login
) {
  if (await restoreSession(page, role)) {
    await persistSession(page, role);

    console.log(
      `[Auth] Existing ${role} session is still valid.`
    );

    return;
  }

  console.log(
    `[Auth] Creating a new ${role} session.`
  );

  await signInFresh(page, login);

  await persistSession(page, role);

  console.log(`[Auth] Saved ${role} session.`);
}

/**
 * Regular tests:
 * Reuses authentication without submitting credentials.
 */
export async function signIn(
  page: Page,
  login: Login
) {
  const role = getRole(login);

  if (await restoreSession(page, role)) {
    return;
  }

  throw new Error(
    `[Auth] ${role} session is missing or expired. ` +
    'Run authentication setup again.'
  );
}

/**
 * Navigates without losing in-memory Auth0 authentication.
 */
export async function openInApp(
  page: Page,
  url: string
) {
  await page.evaluate(path => {
    window.history.pushState({}, '', path);

    window.dispatchEvent(
      new PopStateEvent('popstate')
    );
  }, url);
}