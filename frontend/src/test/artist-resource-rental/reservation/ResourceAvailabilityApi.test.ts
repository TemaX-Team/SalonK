import {
    beforeEach,
    describe,
    expect,
    it,
    vi,
} from 'vitest';

import { apiClient } from '@/shared/api/apiClient';

import { updateResourceAvailability } from
    '@/pages/artist-resource-rental/reservation/helpers/resourceScheduleApi';

vi.mock('@/shared/api/apiClient', () => ({
    apiClient: {
        patch: vi.fn(),
    },
}));

const mockedPatch = vi.mocked(apiClient.patch);

describe('Resource availability API', () => {
    beforeEach(() => {
        vi.resetAllMocks();
        mockedPatch.mockResolvedValue(undefined);
    });

    it('marks a resource as unavailable', async () => {
        await updateResourceAvailability(
            1,
            'Unavailable',
        );

        expect(mockedPatch).toHaveBeenCalledOnce();

        expect(mockedPatch).toHaveBeenCalledWith(
            '/api/v1/resource/1/availability',
            {
                availabilityStatus: 1,
            },
        );
    });

    it('marks a resource as available', async () => {
        await updateResourceAvailability(
            2,
            'Available',
        );

        expect(mockedPatch).toHaveBeenCalledOnce();

        expect(mockedPatch).toHaveBeenCalledWith(
            '/api/v1/resource/2/availability',
            {
                availabilityStatus: 0,
            },
        );
    });

    it('uses the selected resource ID', async () => {
        await updateResourceAvailability(
            42,
            'Unavailable',
        );

        expect(mockedPatch).toHaveBeenCalledWith(
            '/api/v1/resource/42/availability',
            {
                availabilityStatus: 1,
            },
        );
    });

    it('propagates API failures', async () => {
        mockedPatch.mockRejectedValueOnce(
            new Error('HTTP_403'),
        );

        await expect(
            updateResourceAvailability(
                1,
                'Unavailable',
            ),
        ).rejects.toThrow('HTTP_403');
    });
});