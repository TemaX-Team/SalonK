import { test, expect, type Page } from '@playwright/test';

test.use({
    trace: 'off',
    screenshot: 'off',
    video: 'off',
});

test.describe.configure({
    mode: 'default',
    timeout: 90_000,
});

const signInButton =
    /sign\s*in|connexion|se connecter/i;

const signOutButton =
    /sign\s*out|déconnexion|se déconnecter/i;

const accounts = [
    {
        label: 'Client with phone',
        type: 'client',
        email: 'surelythisclients@gmail.com',
        password: 'clientclientclient',
        fullName: 'Jane Doe',
        phoneNumber: '1234567890',
    },
    {
        label: 'Artist with phone',
        type: 'artist',
        email: 'surelythisarist@gmail.com',
        password: 'artistartistartist',
        fullName: 'John Smith',
        phoneNumber: '0987654321',
    },
    {
        label: 'Client without phone',
        type: 'client',
        email: 'nophoneclient@gmail.com',
        password: 'N0phonec',
        fullName: 'Test Client',
        phoneNumber: '',
    },
    {
        label: 'Artist without phone',
        type: 'artist',
        email: 'nophoneartist@gmail.com',
        password: 'N0phonea',
        fullName: 'Test Artist',
        phoneNumber: '',
    },
] as const;

async function login(
    page: Page,
    email: string,
    password: string
) {
    await page.goto('/');

    await page.getByRole('button', {
        name: signInButton,
    }).click();

    await page.locator('input[name="username"]')
        .fill(email);

    await page.locator('input[name="password"]')
        .fill(password);

    await page.getByRole('button', {
        name: /^continue$|^continuer$|^log in$|^sign in$/i,
    }).click();

    await expect(
        page.getByRole('button', {
            name: 'Profile menu',
        })
    ).toBeVisible({
        timeout: 30_000,
    });
}

async function logout(page: Page) {
    await page.getByRole('button', {
        name: 'Profile menu',
    }).click();

    await page.getByRole('button', {
        name: signOutButton,
    }).click();

    await expect(
        page.getByRole('button', {
            name: signInButton,
        })
    ).toBeVisible({
        timeout: 30_000,
    });
}

async function openAuthTestPage(page: Page) {
    await page.goto('/auth-test');

    await expect(
        page.getByRole('heading', {
            name: 'Authentication successful!',
        })
    ).toBeVisible({
        timeout: 30_000,
    });
}

async function verifyAccountType(
    page: Page,
    accountType: string
) {
    await expect(
        page.getByText(`Account type: ${accountType}`, {
            exact: true,
        })
    ).toBeVisible({
        timeout: 30_000,
    });
}

async function verifyFullName(
    page: Page,
    fullName: string
) {
    await expect(
        page.getByText(`Name: ${fullName}`, {
            exact: true,
        })
    ).toBeVisible({
        timeout: 30_000,
    });
}

async function verifyEmail(
    page: Page,
    email: string
) {
    await expect(
        page.getByText(`Email: ${email}`, {
            exact: true,
        })
    ).toBeVisible({
        timeout: 30_000,
    });
}

async function verifyPhoneNumber(
    page: Page,
    phoneNumber: string
) {
    if (phoneNumber === '') {
        await expect(
            page.getByText(
                /^Phone number:\s*(Not provided)?$/
            )
        ).toBeVisible({
            timeout: 30_000,
        });

        return;
    }

    await expect(
        page.getByText(`Phone number: ${phoneNumber}`, {
            exact: true,
        })
    ).toBeVisible({
        timeout: 30_000,
    });
}

for (const account of accounts) {
    test.describe(
        `${account.label} account registration`,
        () => {
            test.skip(
                !account.email ||
                !account.password ||
                account.phoneNumber === undefined,
                `${account.label} test configuration is missing`
            );

            test.beforeEach(async ({ page }) => {
                await login(
                    page,
                    account.email!,
                    account.password!
                );

                await openAuthTestPage(page);
            });

            test(
                'receives the correct account type',
                async ({ page }) => {
                    await verifyAccountType(
                        page,
                        account.type
                    );
                }
            );

            test(
                'account type persists after refresh',
                async ({ page }) => {
                    await verifyAccountType(
                        page,
                        account.type
                    );

                    await page.reload();

                    await verifyAccountType(
                        page,
                        account.type
                    );
                }
            );

            test(
                'account type persists after signing in again',
                async ({ page }) => {
                    await verifyAccountType(
                        page,
                        account.type
                    );

                    await logout(page);

                    await login(
                        page,
                        account.email!,
                        account.password!
                    );

                    await openAuthTestPage(page);

                    await verifyAccountType(
                        page,
                        account.type
                    );
                }
            );

            test(
                'receives the correct full name',
                async ({ page }) => {
                    await verifyFullName(
                        page,
                        account.fullName
                    );
                }
            );

            test(
                'receives the correct email',
                async ({ page }) => {
                    await verifyEmail(
                        page,
                        account.email!
                    );
                }
            );

            test(
                'receives the correct phone number',
                async ({ page }) => {
                    await verifyPhoneNumber(
                        page,
                        account.phoneNumber!
                    );
                }
            );

            test(
                'registration details persist after refresh',
                async ({ page }) => {
                    await verifyAccountType(
                        page,
                        account.type
                    );

                    await verifyFullName(
                        page,
                        account.fullName
                    );

                    await verifyEmail(
                        page,
                        account.email!
                    );

                    await verifyPhoneNumber(
                        page,
                        account.phoneNumber!
                    );

                    await page.reload();

                    await verifyAccountType(
                        page,
                        account.type
                    );

                    await verifyFullName(
                        page,
                        account.fullName
                    );

                    await verifyEmail(
                        page,
                        account.email!
                    );

                    await verifyPhoneNumber(
                        page,
                        account.phoneNumber!
                    );
                }
            );

            test(
                'registration details persist after signing in again',
                async ({ page }) => {
                    await verifyAccountType(
                        page,
                        account.type
                    );

                    await verifyFullName(
                        page,
                        account.fullName
                    );

                    await verifyEmail(
                        page,
                        account.email!
                    );

                    await verifyPhoneNumber(
                        page,
                        account.phoneNumber!
                    );

                    await logout(page);

                    await login(
                        page,
                        account.email!,
                        account.password!
                    );

                    await openAuthTestPage(page);

                    await verifyAccountType(
                        page,
                        account.type
                    );

                    await verifyFullName(
                        page,
                        account.fullName
                    );

                    await verifyEmail(
                        page,
                        account.email!
                    );

                    await verifyPhoneNumber(
                        page,
                        account.phoneNumber!
                    );
                }
            );
        }
    );
}