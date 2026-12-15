
import { expect, type Page } from '@playwright/test';
import {
  existsSync,
  readFileSync,
  mkdirSync,
} from 'node:fs';
import { resolve } from 'node:path';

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

const LOGIN_TIMEOUT = 15_000;
const SESSION_TIMEOUT = 10_000;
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
  return page.locator('.navbar-profile .profile-button');
}

function signInButton(page: Page) {
  return page.locator('.signin-button');
}

function usernameInput(page: Page) {
  return page.locator('input[name="username"]');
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

async function waitForNavbar(page: Page) {
  await profileMenu(page)
    .or(signInButton(page))
    .first()
    .waitFor({
      state: 'attached',
      timeout: SESSION_TIMEOUT,
    });
}

async function clickSignIn(page: Page) {
  const button = signInButton(page);

  // On mobile, the sign-in button is inside
  // the collapsed navigation menu.
  if (!(await button.isVisible())) {
    const hamburger = page.getByRole('button', {
      name: 'Open navigation menu',
    });

    if (await hamburger.isVisible()) {
      await hamburger.click();
    }
  }

  await button.click({
    timeout: ACTION_TIMEOUT,
  });
}

async function closeMobileMenu(page: Page) {
  const button = page.getByRole('button', {
    name: 'Close navigation menu',
  });

  if (await button.isVisible()) {
    await button.click();
  }
}

async function waitForAuthResult(page: Page) {
  await profileMenu(page)
    .or(usernameInput(page))
    .or(authError(page))
    .first()
    .waitFor({
      state: 'attached',
      timeout: LOGIN_TIMEOUT,
    });

  await checkAuthError(page);
}

/**
 * Performs a fresh credential-based Auth0 login.
 * Used by setup and isolated logout tests.
 */
export async function signInFresh(
  page: Page,
  login: Login
) {
  if (!login.email || !login.password) {
    throw new Error('Missing E2E credentials.');
  }

  const role = getRole(login);

  await page.context().clearCookies();

  await page.goto('/', {
    waitUntil: 'domcontentloaded',
    timeout: LOGIN_TIMEOUT,
  });

  await waitForNavbar(page);

  if (await profileMenu(page).count()) {
    throw new Error(
      `[Auth] Expected a signed-out context for fresh ${role} login.`
    );
  }

  await clickSignIn(page);

  await waitForAuthResult(page);

  if (await profileMenu(page).count()) {
    throw new Error(
      `[Auth] Unexpected existing SSO session for ${role}.`
    );
  }

  await usernameInput(page).fill(login.email, {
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

  await profileMenu(page)
    .or(authError(page))
    .first()
    .waitFor({
      state: 'attached',
      timeout: LOGIN_TIMEOUT,
    });

  await checkAuthError(page);

  await expect(profileMenu(page)).toBeAttached({
    timeout: ACTION_TIMEOUT,
  });

  await closeMobileMenu(page);

  console.log(`[Auth] Fresh ${role} login successful.`);
}

/**
 * Saves the current cookies and browser storage.
 */
async function persistSession(
  page: Page,
  role: Role
) {
  mkdirSync(authDirectory, {
    recursive: true,
  });

  await page.context().storageState({
    path: getAuthFile(role),
  });
}

/**
 * Restores an existing Auth0 session without
 * submitting the account credentials again.
 */
async function restoreSession(
  page: Page,
  role: Role
): Promise<boolean> {
  const authFile = getAuthFile(role);

  if (!existsSync(authFile)) {
    console.warn(`[Auth] No saved ${role} session.`);

    return false;
  }

  try {
    const state = JSON.parse(
      readFileSync(authFile, 'utf8')
    );

    await page.context().clearCookies();

    await page.context().addCookies(
      state.cookies
    );

    await page.goto('/', {
      waitUntil: 'domcontentloaded',
      timeout: LOGIN_TIMEOUT,
    });

    // Wait until Auth0 has finished initializing.
    await waitForNavbar(page);

    if (await profileMenu(page).count()) {
      await closeMobileMenu(page);

      console.log(`[Auth] Reused ${role} session.`);

      return true;
    }

    // The application has no in-memory token yet.
    // Try the existing Auth0 SSO session.
    await clickSignIn(page);

    await waitForAuthResult(page);

    if (await profileMenu(page).count()) {
      await closeMobileMenu(page);

      console.log(`[Auth] Reused ${role} SSO session.`);

      return true;
    }

    console.warn(
      `[Auth] ${role} session requires credentials again.`
    );

    return false;
  } catch (error) {
    console.warn(
      `[Auth] Failed to restore ${role} session:`,
      error instanceof Error
        ? error.message
        : String(error)
    );

    return false;
  }
}

/**
 * Setup only: creates or refreshes the saved session.
 */
export async function saveAuthSession(
  page: Page,
  role: Role,
  login: Login
) {
  if (!(await restoreSession(page, role))) {
    console.log(
      `[Auth] Creating new ${role} session.`
    );

    await signInFresh(page, login);
  }

  await persistSession(page, role);

  console.log(`[Auth] Saved ${role} session.`);
}

/**
 * Regular tests: reuse existing authentication
 * and preserve any updated session cookies.
 */
export async function signIn(
  page: Page,
  login: Login
) {
  const role = getRole(login);

  if (!(await restoreSession(page, role))) {
    throw new Error(
      `[Auth] Could not restore ${role} session. ` +
      'Check the preceding authentication logs.'
    );
  }

  // Preserve cookies updated during silent
  // authentication or an SSO redirect.
  await persistSession(page, role);
}

/**
 * Navigates without discarding Auth0's
 * in-memory access token.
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
