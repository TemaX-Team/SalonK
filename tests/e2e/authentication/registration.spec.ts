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
        type: 'client',
        email: 'surelythisclients@gmail.com',
        password: 'clientclientclient',
        fullName: 'Jane Doe',
        phoneNumber: '1234567890',
    },
    {
        type: 'artist',
        email: 'surelythisarist@gmail.com',
        password: 'artistartistartist',
        fullName: 'John Smith' ,
        phoneNumber: '0987654321',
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

async function verifyPhoneNumber(
    page: Page,
    phoneNumber: string
) {
    await expect(
        page.getByText(`Phone number: ${phoneNumber}`, {
            exact: true,
        })
    ).toBeVisible({
        timeout: 30_000,
    });
}

for (const account of accounts) {
    test.describe(`${account.type} account registration`, () => {
        test.skip(
            !account.email || !account.password,
            `${account.type} test credentials are missing`
        );

        test.beforeEach(async ({ page }) => {
            await login(
                page,
                account.email!,
                account.password!
            );

            await openAuthTestPage(page);
        });

        test('receives the correct account type', async ({ page }) => {
            await verifyAccountType(
                page,
                account.type
            );
        });

        test('account type persists after refresh', async ({ page }) => {
            await verifyAccountType(
                page,
                account.type
            );

            await page.reload();

            await verifyAccountType(
                page,
                account.type
            );
        });

        test('account type persists after signing in again', async ({ page }) => {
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
        });

        test('receives the correct full name', async ({ page }) => {
            test.skip(
                !account.fullName,
                'Expected full name is missing'
            );

            await verifyFullName(
                page,
                account.fullName!
            );
        });

        test('receives the correct phone number', async ({ page }) => {
            test.skip(
                !account.phoneNumber,
                'Expected phone number is missing'
            );

            await verifyPhoneNumber(
                page,
                account.phoneNumber!
            );
        });

        test('registration details persist after refresh', async ({ page }) => {
            test.skip(
                !account.fullName || !account.phoneNumber,
                'Expected registration details are missing'
            );

            await verifyAccountType(page, account.type);
            await verifyFullName(page, account.fullName!);
            await verifyPhoneNumber(page, account.phoneNumber!);

            await page.reload();

            await verifyAccountType(page, account.type);
            await verifyFullName(page, account.fullName!);
            await verifyPhoneNumber(page, account.phoneNumber!);
        });

        test('registration details persist after signing in again', async ({ page }) => {
            test.skip(
                !account.fullName || !account.phoneNumber,
                'Expected registration details are missing'
            );

            await verifyAccountType(page, account.type);
            await verifyFullName(page, account.fullName!);
            await verifyPhoneNumber(page, account.phoneNumber!);

            await logout(page);

            await login(
                page,
                account.email!,
                account.password!
            );

            await openAuthTestPage(page);

            await verifyAccountType(page, account.type);
            await verifyFullName(page, account.fullName!);
            await verifyPhoneNumber(page, account.phoneNumber!);
        });
    });
}