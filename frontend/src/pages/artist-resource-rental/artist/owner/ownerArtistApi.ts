import { apiClient } from '@/shared/api/apiClient';

import type {
  OwnerArtistSummary,
  OwnerArtistProfile,
  UpdateArtistProfile,
} from './ownerArtistTypes';

const BASE_URL = '/api/v2/artists';

export const ownerArtistApi = {
  searchArtists(
    searchTerm = '',
    signal?: AbortSignal
  ): Promise<OwnerArtistSummary[]> {
    const params = new URLSearchParams();

    if (searchTerm.trim()) {
      params.set('searchTerm', searchTerm.trim());
    }

    const query = params.toString();

    const endpoint = query ? `${BASE_URL}?${query}` : BASE_URL;

    return apiClient.get<OwnerArtistSummary[]>(endpoint, { signal });
  },

  getArtistProfile(
    artistId: string,
    signal?: AbortSignal
  ): Promise<OwnerArtistProfile> {
    return apiClient.get<OwnerArtistProfile>(
      `${BASE_URL}/${encodeURIComponent(artistId)}/owner-profile`,
      { signal }
    );
  },

  /** SLK-64: approves (true) or removes the approval of (false) an artist. */
  setArtistAuthorization(
    artistId: string,
    isAuthorized: boolean
  ): Promise<OwnerArtistProfile> {
    return apiClient.put<OwnerArtistProfile>(
      `${BASE_URL}/${encodeURIComponent(artistId)}/authorization`,
      { isAuthorized }
    );
  },

  updateArtistProfile(
    artistId: string,
    request: UpdateArtistProfile
  ): Promise<OwnerArtistProfile> {
    return apiClient.put<OwnerArtistProfile>(
      `${BASE_URL}/${encodeURIComponent(artistId)}/owner-profile`,
      request
    );
  },
};
