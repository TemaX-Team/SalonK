import { apiClient } from '@/shared/api/apiClient';

import type {
    ClientProfile,
    UpdateOwnProfile,
} from './clientProfileTypes';

const BASE_URL = '/api/v1/clients/me';

export const clientProfileApi = {
    getMyProfile(signal?: AbortSignal): Promise<ClientProfile> {
        return apiClient.get<ClientProfile>(BASE_URL, {
            signal,
        });
    },

    updateMyProfile(
        request: UpdateOwnProfile
    ): Promise<ClientProfile> {
        return apiClient.put<ClientProfile>(
            BASE_URL,
            request
        );
    },
};