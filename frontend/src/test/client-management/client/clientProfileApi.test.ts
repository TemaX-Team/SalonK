import {
    describe,
    it,
    expect,
    vi,
    beforeEach,
} from 'vitest';

import { apiClient } from '@/shared/api/apiClient';
import { clientProfileApi } from '@/pages/client-management/client/clientProfileApi';

vi.mock('@/shared/api/apiClient', () => ({
    apiClient: {
        get: vi.fn(),
        put: vi.fn(),
    },
}));

const profile = {
    clientId: '1',
    fullName: 'Maria Garcia',
    email: 'maria@example.com',
    phoneNumber: '5145550105',
    status: 'Active',
    canBookRecurring: false,
    notificationPreference: 'Email',
};

const request = {
    fullName: 'Maria Updated',
    email: 'updated@example.com',
    phoneNumber: '5145559999',
};

describe('clientProfileApi', () => {
    beforeEach(() => {
        vi.resetAllMocks();
    });

    it('retrieves the authenticated client profile using V1', async () => {
        vi.mocked(apiClient.get).mockResolvedValue(profile);

        const result = await clientProfileApi.getMyProfile();

        expect(result).toEqual(profile);

        expect(apiClient.get).toHaveBeenCalledWith(
            '/api/v1/clients/me',
            { signal: undefined }
        );
    });

    it('passes the cancellation signal', async () => {
        const controller = new AbortController();

        vi.mocked(apiClient.get).mockResolvedValue(profile);

        await clientProfileApi.getMyProfile(controller.signal);

        expect(apiClient.get).toHaveBeenCalledWith(
            '/api/v1/clients/me',
            { signal: controller.signal }
        );
    });

    it('updates the authenticated client profile using V1', async () => {
        const updated = { ...profile, ...request };

        vi.mocked(apiClient.put).mockResolvedValue(updated);

        const result =
            await clientProfileApi.updateMyProfile(request);

        expect(result).toEqual(updated);

        expect(apiClient.put).toHaveBeenCalledWith(
            '/api/v1/clients/me',
            request
        );
    });

    it('supports clearing the optional phone number', async () => {
        const payload = {
            ...request,
            phoneNumber: null,
        };

        vi.mocked(apiClient.put).mockResolvedValue({
            ...profile,
            ...payload,
            phoneNumber: '',
        });

        await clientProfileApi.updateMyProfile(payload);

        expect(apiClient.put).toHaveBeenCalledWith(
            '/api/v1/clients/me',
            payload
        );
    });

    it.each([401, 403, 404, 500])(
        'propagates GET error %s',
        async status => {
            vi.mocked(apiClient.get).mockRejectedValue(
                new Error(`HTTP_${status}`)
            );

            await expect(
                clientProfileApi.getMyProfile()
            ).rejects.toThrow(`HTTP_${status}`);
        }
    );

    it.each([400, 401, 403, 404, 500])(
        'propagates PUT error %s',
        async status => {
            vi.mocked(apiClient.put).mockRejectedValue(
                new Error(`HTTP_${status}`)
            );

            await expect(
                clientProfileApi.updateMyProfile(request)
            ).rejects.toThrow(`HTTP_${status}`);
        }
    );
});