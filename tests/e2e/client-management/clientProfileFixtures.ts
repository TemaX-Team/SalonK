import type { Page } from '@playwright/test';

export const profile = {
    clientId: '1',
    fullName: 'Maria Garcia',
    email: 'maria@example.com',
    phoneNumber: '5145550105',
    status: 'Active',
    canBookRecurring: false,
    notificationPreference: 'Email',
};

export async function mockClientProfileApi(page: Page) {
    let currentProfile = { ...profile };

    await page.route(
        /\/api\/v1\/clients\/me$/,
        async route => {
            const request = route.request();

            if (request.method() === 'GET') {
                await route.fulfill({
                    status: 200,
                    json: currentProfile,
                });

                return;
            }

            if (request.method() === 'PUT') {
                const body = request.postDataJSON();

                currentProfile = {
                    ...currentProfile,
                    fullName: body.fullName,
                    email: body.email,
                    phoneNumber: body.phoneNumber ?? '',
                };

                await route.fulfill({
                    status: 200,
                    json: currentProfile,
                });

                return;
            }

            await route.fulfill({ status: 405 });
        }
    );
}