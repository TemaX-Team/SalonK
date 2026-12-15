import {
    describe,
    it,
    expect,
    vi,
    beforeEach,
    afterEach,
} from 'vitest';

import { ownerClientApi } from '@/pages/client-management/owner/helpers/ownerClientApi';

const fetchMock = vi.fn();

const client = {
    clientId: '1',
    fullName: 'Charlotte Bouchard',
    email: 'charlotte@example.com',
    phoneNumber: '5145550104',
};

const profile = {
    ...client,
    notes: 'Prefers morning appointments.',
    appointmentHistory: [],
};

const updateRequest = {
    fullName: 'Charlotte Bouchard',
    email: 'charlotte@example.com',
    phoneNumber: '5145550104',
    notes: 'Updated notes',
};

function mockResponse(body: unknown, status = 200) {
    fetchMock.mockResolvedValue(
        new Response(JSON.stringify(body), {
            status,
            headers: {
                'Content-Type': 'application/json',
            },
        }),
    );
}

describe('ownerClientApi', () => {
    beforeEach(() => {
        vi.resetAllMocks();
        vi.stubGlobal('fetch', fetchMock);
    });

    afterEach(() => {
        vi.unstubAllGlobals();
    });

    it('retrieves all clients', async () => {
        mockResponse([client]);

        const result = await ownerClientApi.searchClients();

        expect(result).toEqual([client]);

        expect(fetchMock).toHaveBeenCalledWith(
            expect.stringMatching(/\/api\/v2\/clients$/),
            expect.objectContaining({
                method: 'GET',
                cache: 'no-store',
            }),
        );
    });

    it.each([
        'Charlotte',
        'charlotte@example.com',
        '5145550104',
    ])('searches clients using %s', async searchTerm => {
        mockResponse([client]);

        const result =
            await ownerClientApi.searchClients(searchTerm);

        expect(result).toEqual([client]);

        expect(fetchMock).toHaveBeenCalledWith(
            expect.stringContaining(
                `/api/v2/clients?${new URLSearchParams({
                    searchTerm,
                }).toString()}`,
            ),
            expect.objectContaining({
                method: 'GET',
            }),
        );
    });

    it('trims search terms', async () => {
        mockResponse([client]);

        await ownerClientApi.searchClients('  Charlotte  ');

        expect(fetchMock).toHaveBeenCalledWith(
            expect.stringContaining(
                '/api/v2/clients?searchTerm=Charlotte',
            ),
            expect.any(Object),
        );
    });

    it('ignores whitespace-only search terms', async () => {
        mockResponse([client]);

        await ownerClientApi.searchClients('   ');

        expect(fetchMock).toHaveBeenCalledWith(
            expect.stringMatching(/\/api\/v2\/clients$/),
            expect.any(Object),
        );
    });

    it('encodes special characters in search terms', async () => {
        mockResponse([]);

        await ownerClientApi.searchClients('Marie & Sophie');

        expect(fetchMock).toHaveBeenCalledWith(
            expect.stringContaining(
                'searchTerm=Marie+%26+Sophie',
            ),
            expect.any(Object),
        );
    });

    it('returns an empty list when no clients match', async () => {
        mockResponse([]);

        const result =
            await ownerClientApi.searchClients('Unknown');

        expect(result).toEqual([]);
    });

    it('retrieves a complete client profile', async () => {
        mockResponse(profile);

        const result =
            await ownerClientApi.getClientProfile('1');

        expect(result).toEqual(profile);

        expect(fetchMock).toHaveBeenCalledWith(
            expect.stringContaining(
                '/api/v2/clients/1/owner-profile',
            ),
            expect.objectContaining({
                method: 'GET',
            }),
        );
    });

    it('encodes client identifiers safely', async () => {
        mockResponse(profile);

        await ownerClientApi.getClientProfile('client/1');

        expect(fetchMock).toHaveBeenCalledWith(
            expect.stringContaining(
                '/clients/client%2F1/owner-profile',
            ),
            expect.any(Object),
        );
    });

    it('updates a client profile', async () => {
        const updatedProfile = {
            ...profile,
            ...updateRequest,
        };

        mockResponse(updatedProfile);

        const result =
            await ownerClientApi.updateClientProfile(
                '1',
                updateRequest,
            );

        expect(result).toEqual(updatedProfile);

        expect(fetchMock).toHaveBeenCalledWith(
            expect.stringContaining(
                '/api/v2/clients/1/owner-profile',
            ),
            expect.objectContaining({
                method: 'PUT',
                body: JSON.stringify(updateRequest),
            }),
        );
    });

    it('supports clearing optional fields', async () => {
        const request = {
            ...updateRequest,
            phoneNumber: null,
            notes: null,
        };

        mockResponse({
            ...profile,
            phoneNumber: '',
            notes: null,
        });

        await ownerClientApi.updateClientProfile('1', request);

        expect(fetchMock).toHaveBeenCalledWith(
            expect.any(String),
            expect.objectContaining({
                method: 'PUT',
                body: JSON.stringify(request),
            }),
        );
    });

    it('passes the search cancellation signal', async () => {
        mockResponse([client]);

        const controller = new AbortController();

        await ownerClientApi.searchClients(
            'Charlotte',
            controller.signal,
        );

        expect(fetchMock).toHaveBeenCalledWith(
            expect.any(String),
            expect.objectContaining({
                signal: controller.signal,
            }),
        );
    });

    it('passes the profile cancellation signal', async () => {
        mockResponse(profile);

        const controller = new AbortController();

        await ownerClientApi.getClientProfile(
            '1',
            controller.signal,
        );

        expect(fetchMock).toHaveBeenCalledWith(
            expect.any(String),
            expect.objectContaining({
                signal: controller.signal,
            }),
        );
    });

    it.each([401, 403, 500])(
        'rejects search HTTP status %s',
        async status => {
            mockResponse({ code: 'ERROR' }, status);

            await expect(
                ownerClientApi.searchClients(),
            ).rejects.toThrow(`HTTP_${status}`);
        },
    );

    it.each([401, 403, 404, 500])(
        'rejects profile HTTP status %s',
        async status => {
            mockResponse({ code: 'ERROR' }, status);

            await expect(
                ownerClientApi.getClientProfile('1'),
            ).rejects.toThrow(`HTTP_${status}`);
        },
    );

    it.each([400, 401, 403, 404, 500])(
        'rejects update HTTP status %s',
        async status => {
            mockResponse({ code: 'ERROR' }, status);

            await expect(
                ownerClientApi.updateClientProfile(
                    '1',
                    updateRequest,
                ),
            ).rejects.toThrow(`HTTP_${status}`);
        },
    );

    it('propagates network errors', async () => {
        fetchMock.mockRejectedValue(
            new Error('Network error'),
        );

        await expect(
            ownerClientApi.searchClients(),
        ).rejects.toThrow('Network error');
    });
});