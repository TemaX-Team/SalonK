import type { Page } from '@playwright/test';

export const clientsUrl = '/owner/clients';

export const clients = [
    {
        clientId: 'client-1',
        fullName: 'Charlotte Bouchard',
        email: 'charlotte@example.com',
        phoneNumber: '5145550104',
        notes: 'Prefers morning appointments.',
        appointmentHistory: [
            {
                appointmentId: 'appointment-1',
                serviceNamesFr: ['Manucure'],
                serviceNamesEn: ['Manicure'],
                startTime: '2026-12-01T09:00:00-05:00',
                endTime: '2026-12-01T10:00:00-05:00',
                status: 'Paid',
            },
        ],
    },
    {
        clientId: 'client-2',
        fullName: 'Emma Gagnon',
        email: 'emma@example.com',
        phoneNumber: '5145550102',
        notes: '',
        appointmentHistory: [],
    },
];

export async function mockClientsApi(page: Page) {
    let currentClients = clients.map(client => ({
        ...client,
    }));

    await page.route(
        /\/api\/v[12]\/clients(?:\?.*)?$/,
        async route => {
            if (route.request().method() !== 'GET') {
                await route.continue();
                return;
            }

            const url = new URL(route.request().url());

            const searchTerm = (
                url.searchParams.get('searchTerm') ?? ''
            ).trim().toLowerCase();

            const filteredClients = currentClients.filter(
                client =>
                    client.fullName.toLowerCase().includes(searchTerm) ||
                    client.email.toLowerCase().includes(searchTerm) ||
                    client.phoneNumber.includes(searchTerm),
            );

            await route.fulfill({
                status: 200,
                contentType: 'application/json',
                json: filteredClients.map(client => ({
                    clientId: client.clientId,
                    fullName: client.fullName,
                    email: client.email,
                    phoneNumber: client.phoneNumber,
                })),
            });
        },
    );

    await page.route(
        /\/api\/v[12]\/clients\/[^/?]+\/owner-profile(?:\?.*)?$/,
        async route => {
            const request = route.request();
            const url = new URL(request.url());

            const segments = url.pathname.split('/');
            const clientId = decodeURIComponent(
                segments[segments.length - 2],
            );

            const client = currentClients.find(
                item => item.clientId === clientId,
            );

            if (!client) {
                await route.fulfill({
                    status: 404,
                    json: {
                        code: 'CLIENT_PROFILE_NOT_FOUND',
                    },
                });

                return;
            }

            if (request.method() === 'PUT') {
                const body = request.postDataJSON();

                const updatedClient = {
                    ...client,
                    fullName: body.fullName,
                    email: body.email,
                    phoneNumber: body.phoneNumber ?? '',
                    notes: body.notes ?? '',
                };

                currentClients = currentClients.map(item =>
                    item.clientId === clientId
                        ? updatedClient
                        : item,
                );

                await route.fulfill({
                    status: 200,
                    contentType: 'application/json',
                    json: updatedClient,
                });

                return;
            }

            if (request.method() === 'GET') {
                await route.fulfill({
                    status: 200,
                    contentType: 'application/json',
                    json: client,
                });

                return;
            }

            await route.fulfill({
                status: 405,
            });
        },
    );
}