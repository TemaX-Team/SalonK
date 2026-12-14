
import { test, expect, type Page } from '@playwright/test';
import {
  clientLogin,
  signIn,
  signInFresh,
  openInApp,
} from '../auth/signIn';

const signInButton = /sign\s*in|connexion|se connecter/i;
const signOutButton = /sign\s*out|déconnexion|se déconnecter/i;
const profileButton = 'Profile menu';

async function logout(page: Page) {
  await page
    .getByRole('button', { name: profileButton })
    .click();

  await page
    .getByRole('button', { name: signOutButton })
    .click();

  await expect(
    page.getByRole('button', { name: signInButton }),
  ).toBeVisible({ timeout: 30_000 });
}

async function expectDenied(page: Page) {
  await expect(
    page.getByRole('heading', {
      name: /accès refusé|access denied/i,
    }),
  ).toBeVisible({ timeout: 30_000 });
}

test.describe.configure({ timeout: 30_000 });

test.describe('Unauthenticated access', () => {
  test('displays the sign-in button', async ({ page }) => {
    await page.goto('/');

    await expect(
      page.getByRole('button', { name: signInButton }),
    ).toBeVisible();
  });

  test('prevents signed-out users from accessing protected routes',
    async ({ page }) => {
      await page.goto('/client/schedule');
      await expectDenied(page);

      await page.goto('/artist/schedule');
      await expectDenied(page);

      await page.goto('/owner/schedule');
      await expectDenied(page);
    },
  );

  test('does not display profile controls when signed out',
    async ({ page }) => {
      await page.goto('/');

      await expect(
        page.getByRole('button', { name: profileButton }),
      ).not.toBeVisible();

      await expect(
        page.getByRole('button', { name: signInButton }),
      ).toBeVisible();
    },
  );
});

test.describe('Authenticated client', () => {
  test.skip(
    !clientLogin.email || !clientLogin.password,
    'Client test credentials are missing.',
  );

  test.beforeEach(async ({ page }) => {
    await signIn(page, clientLogin);
  });

  test('existing user can sign in', async ({ page }) => {
    await expect(
      page.getByRole('button', { name: profileButton }),
    ).toBeVisible();

    await expect(
      page.getByRole('button', { name: signInButton }),
    ).not.toBeVisible();
  });

  test('can access the Client schedule', async ({ page }) => {
    await openInApp(page, '/client/schedule');

    await expect(page).toHaveURL('/client/schedule');

    await expect(
      page.getByRole('main'),
    ).toBeVisible();

    await expect(
      page.getByRole('heading', {
        name: /accès refusé|access denied/i,
      }),
    ).toHaveCount(0);
  });

  test('cannot access Artist or Owner schedules',
    async ({ page }) => {
      await openInApp(page, '/artist/schedule');
      await expectDenied(page);

      await openInApp(page, '/owner/schedule');
      await expectDenied(page);
    },
  );

  test('remains authenticated after refreshing', async ({ page }) => {
    await page.reload();

    await expect(
      page.getByRole('button', { name: profileButton }),
    ).toBeVisible({ timeout: 30_000 });
  });

  test('retains protected-route access after refreshing',
    async ({ page }) => {
      await openInApp(page, '/client/schedule');

      await expect(
        page.getByRole('main'),
      ).toBeVisible();

      await page.reload();

      await expect(
        page.getByRole('main'),
      ).toBeVisible({ timeout: 30_000 });

      await expect(
        page.getByRole('heading', {
          name: /accès refusé|access denied/i,
        }),
      ).toHaveCount(0);
    },
  );

  test('profile dropdown is closed by default', async ({ page }) => {
    await expect(
      page.getByRole('button', { name: profileButton }),
    ).toHaveAttribute('aria-expanded', 'false');

    await expect(
      page.getByRole('button', { name: signOutButton }),
    ).not.toBeVisible();
  });

  test('profile dropdown opens and closes', async ({ page }) => {
    const profile = page.getByRole('button', {
      name: profileButton,
    });

    await profile.click();

    await expect(profile)
      .toHaveAttribute('aria-expanded', 'true');

    await expect(
      page.getByRole('button', { name: signOutButton }),
    ).toBeVisible();

    await profile.click();

    await expect(profile)
      .toHaveAttribute('aria-expanded', 'false');
  });

  test('user can sign out', async ({ page }) => {
    await logout(page);

    await expect(
      page.getByRole('button', { name: profileButton }),
    ).not.toBeVisible();
  });

  test('signed-out user loses protected-route access',
    async ({ page }) => {
      await openInApp(page, '/client/schedule');

      await logout(page);

      await page.goto('/client/schedule');

      await expectDenied(page);
    },
  );

  test.describe('Client logout isolation', () => {
    test.describe.configure({
      mode: 'default',
      timeout: 40_000,
    });

    test.skip(
      !clientLogin.email || !clientLogin.password,
      'Client test credentials are missing.',
    );

    test.beforeEach(async ({ page }) => {
      await signInFresh(page, clientLogin);
    });

    test('user can sign out', async ({ page }) => {
      await logout(page);

      await expect(
        page.getByRole('button', {
          name: profileButton,
        }),
      ).not.toBeVisible();
    });

    test('signed-out user loses protected-route access',
      async ({ page }) => {
        await openInApp(page, '/client/schedule');

        await logout(page);

        await page.goto('/client/schedule');

        await expectDenied(page);
      },
    );
  });
});
