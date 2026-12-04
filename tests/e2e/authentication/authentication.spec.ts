import { test, expect, type Page } from '@playwright/test';

/* ==============================
   Authentication configuration
   ============================== */

test.use({
    trace: 'off',
    screenshot: 'off',
    video: 'off',
});

test.describe.configure({
    mode: 'default',
    timeout: 90_000,
});

const email = process.env.E2E_AUTH_EMAIL;
const password = process.env.E2E_AUTH_PASSWORD;

const signInButton =
    /sign\s*in|connexion|se connecter/i;

const signOutButton =
    /sign\s*out|déconnexion|se déconnecter/i;

const profileButton = 'Profile menu';

const protectedPageHeading =
    'Authentication successful!';

/* ==============================
   Authentication helpers
   ============================== */

async function login(page: Page) {
    if (!email || !password) {
        throw new Error(
            'Auth0 test credentials are missing.'
        );
    }

    await page.goto('/');

    await page.getByRole('button', {
        name: signInButton,
    }).click();

    // Auth0 Universal Login
    await page.locator('input[name="username"]')
        .fill(email);

    await page.locator('input[name="password"]')
        .fill(password);

    await page.getByRole('button', {
        name: /^continue$|^continuer$|^log in$/i,
    }).click();

    // Wait for authentication to complete
    await expect(
        page.getByRole('button', {
            name: profileButton,
        })
    ).toBeVisible({ timeout: 30_000 });

    await expect(
        page.getByRole('button', {
            name: signInButton,
        })
    ).not.toBeVisible();
}

async function openProfileMenu(page: Page) {
    await page.getByRole('button', {
        name: profileButton,
    }).click();

    await expect(
        page.getByRole('button', {
            name: signOutButton,
        })
    ).toBeVisible();
}

async function logout(page: Page) {
    await openProfileMenu(page);

    await page.getByRole('button', {
        name: signOutButton,
    }).click();

    // Wait for logout and redirection
    await expect(
        page.getByRole('button', {
            name: signInButton,
        })
    ).toBeVisible({ timeout: 30_000 });

    await expect(
        page.getByRole('button', {
            name: profileButton,
        })
    ).not.toBeVisible();
}

/* ==============================
   Unauthenticated access
   ============================== */

test.describe('Unauthenticated access', () => {

    // TEST 1
    test('displays the sign-in button', async ({ page }) => {
        await page.goto('/');

        await expect(
            page.getByRole('button', {
                name: signInButton,
            })
        ).toBeVisible();
    });

    // TEST 2
    test('redirects unauthenticated users to the homepage',
        async ({ page }) => {

            await page.goto('/auth-test');

            await expect(page).toHaveURL('/', {
                timeout: 30_000,
            });

            await expect(
                page.getByRole('button', {
                    name: signInButton,
                })
            ).toBeVisible();

            await expect(
                page.getByRole('heading', {
                    name: protectedPageHeading,
                })
            ).not.toBeVisible();
        }
    );

    // TEST 3
    test('does not display profile controls when signed out',
        async ({ page }) => {

            await page.goto('/');

            await expect(
                page.getByRole('button', {
                    name: signInButton,
                })
            ).toBeVisible();

            await expect(
                page.getByRole('button', {
                    name: profileButton,
                })
            ).not.toBeVisible();

            await expect(
                page.getByRole('button', {
                    name: signOutButton,
                })
            ).not.toBeVisible();
        }
    );
});

/* ==============================
   Authenticated access
   ============================== */

test.describe('Authenticated access', () => {

    test.skip(
        !email || !password,
        'Auth0 test credentials are missing'
    );

    // TEST 4
    test('existing user can successfully sign in',
        async ({ page }) => {

            await login(page);

            await expect(page).toHaveURL('/');

            await expect(
                page.getByRole('button', {
                    name: profileButton,
                })
            ).toBeVisible();

            await expect(
                page.getByRole('button', {
                    name: signInButton,
                })
            ).not.toBeVisible();
        }
    );

    // TEST 5
    test('authenticated user can access protected pages',
        async ({ page }) => {

            await login(page);

            await page.goto('/auth-test');

            await expect(page).toHaveURL('/auth-test');

            await expect(
                page.getByRole('heading', {
                    name: protectedPageHeading,
                })
            ).toBeVisible({ timeout: 30_000 });

            await expect(
                page.getByText('Authenticated: Yes', {
                    exact: true,
                })
            ).toBeVisible();
        }
    );

    // TEST 6
    test('displays the authenticated user email',
        async ({ page }) => {

            await login(page);

            await page.goto('/auth-test');

            await expect(
                page.getByText(`Email: ${email}`, {
                    exact: true,
                })
            ).toBeVisible({ timeout: 30_000 });
        }
    );

    // TEST 7
    test('user remains authenticated after refreshing',
        async ({ page }) => {

            await login(page);

            await page.reload();

            await expect(
                page.getByRole('button', {
                    name: profileButton,
                })
            ).toBeVisible({ timeout: 30_000 });

            await expect(
                page.getByRole('button', {
                    name: signInButton,
                })
            ).not.toBeVisible();
        }
    );

    // TEST 8
    test('protected page remains accessible after refreshing',
        async ({ page }) => {

            await login(page);

            await page.goto('/auth-test');

            await expect(
                page.getByRole('heading', {
                    name: protectedPageHeading,
                })
            ).toBeVisible({ timeout: 30_000 });

            await page.reload();

            await expect(
                page.getByRole('heading', {
                    name: protectedPageHeading,
                })
            ).toBeVisible({ timeout: 30_000 });

            await expect(page).toHaveURL('/auth-test');
        }
    );
});

/* ==============================
   Profile dropdown
   ============================== */

test.describe('Profile dropdown', () => {

    test.skip(
        !email || !password,
        'Auth0 test credentials are missing'
    );

    // TEST 9
    test('profile dropdown is closed by default',
        async ({ page }) => {

            await login(page);

            await expect(
                page.getByRole('button', {
                    name: profileButton,
                })
            ).toHaveAttribute('aria-expanded', 'false');

            await expect(
                page.getByRole('button', {
                    name: signOutButton,
                })
            ).not.toBeVisible();
        }
    );

    // TEST 10
    test('profile dropdown opens and closes correctly',
        async ({ page }) => {

            await login(page);

            const profile = page.getByRole('button', {
                name: profileButton,
            });

            await profile.click();

            await expect(profile)
                .toHaveAttribute('aria-expanded', 'true');

            await expect(
                page.getByRole('button', {
                    name: signOutButton,
                })
            ).toBeVisible();

            await profile.click();

            await expect(profile)
                .toHaveAttribute('aria-expanded', 'false');

            await expect(
                page.getByRole('button', {
                    name: signOutButton,
                })
            ).not.toBeVisible();
        }
    );
});

/* ==============================
   Logout
   ============================== */

test.describe('Logout', () => {

    test.skip(
        !email || !password,
        'Auth0 test credentials are missing'
    );

    // TEST 11
    test('user can sign out using the profile dropdown',
        async ({ page }) => {

            await login(page);

            await logout(page);

            await expect(page).toHaveURL('/');

            await expect(
                page.getByRole('button', {
                    name: signInButton,
                })
            ).toBeVisible();

            await expect(
                page.getByRole('button', {
                    name: profileButton,
                })
            ).not.toBeVisible();
        }
    );

    // TEST 12
    test('signed-out user loses access to protected pages',
        async ({ page }) => {

            await login(page);

            await page.goto('/auth-test');

            await expect(
                page.getByRole('heading', {
                    name: protectedPageHeading,
                })
            ).toBeVisible({ timeout: 30_000 });

            await logout(page);

            await page.goto('/auth-test');

            await expect(page).toHaveURL('/', {
                timeout: 30_000,
            });

            await expect(
                page.getByRole('heading', {
                    name: protectedPageHeading,
                })
            ).not.toBeVisible();

            await expect(
                page.getByRole('button', {
                    name: signInButton,
                })
            ).toBeVisible();
        }
    );
});