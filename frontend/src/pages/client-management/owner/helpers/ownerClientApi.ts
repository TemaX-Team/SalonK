import { apiClient } from '@/shared/api/apiClient';

import type {
  OwnerClientSummary,
  OwnerClientProfile,
  UpdateClientProfile,
  CreateClientReport,
  ClientReport,
  ClientReports,
} from '@/pages/client-management/owner/helpers/ownerClientTypes';

const BASE_URL = '/api/v2/clients';

export const ownerClientApi = {
  searchClients(
    searchTerm = '',
    signal?: AbortSignal
  ): Promise<OwnerClientSummary[]> {
    const params = new URLSearchParams();

    if (searchTerm.trim()) {
      params.set('searchTerm', searchTerm.trim());
    }

    const query = params.toString();

    const endpoint = query ? `${BASE_URL}?${query}` : BASE_URL;

    return apiClient.get<OwnerClientSummary[]>(endpoint, { signal });
  },

  getClientProfile(
    clientId: string,
    signal?: AbortSignal
  ): Promise<OwnerClientProfile> {
    return apiClient.get<OwnerClientProfile>(
      `${BASE_URL}/${encodeURIComponent(clientId)}/owner-profile`,
      { signal }
    );
  },

  updateClientProfile(
    clientId: string,
    request: UpdateClientProfile
  ): Promise<OwnerClientProfile> {
    return apiClient.put<OwnerClientProfile>(
      `${BASE_URL}/${encodeURIComponent(clientId)}/owner-profile`,
      request
    );
  },

  getClientReports(
    clientId: string,
    signal?: AbortSignal
  ): Promise<ClientReports> {
    return apiClient.get<ClientReports>(
      `${BASE_URL}/${encodeURIComponent(clientId)}/reports`,
      { signal }
    );
  },

  createClientReport(
    clientId: string,
    request: CreateClientReport
  ): Promise<ClientReport> {
    return apiClient.post<ClientReport>(
      `${BASE_URL}/${encodeURIComponent(clientId)}/reports`,
      request
    );
  },
};
