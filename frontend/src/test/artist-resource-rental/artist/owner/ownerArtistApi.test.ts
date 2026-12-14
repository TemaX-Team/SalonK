import { beforeEach, describe, expect, it, vi } from 'vitest';
import { apiClient } from '@/shared/api/apiClient';
import { ownerArtistApi } from '@/pages/artist-resource-rental/artist/owner/ownerArtistApi';

vi.mock('@/shared/api/apiClient', () => ({
  apiClient: {
    get: vi.fn(),
    put: vi.fn(),
  },
}));

const artist = {
  artistId: '1',
  name: 'Emma Laurent',
  email: 'emma@example.com',
  phoneNumber: '5145550105',
};

const profile = {
  ...artist,
  notes: 'Private owner notes',
};

const updateRequest = {
  name: 'Emma Updated',
  email: 'updated@example.com',
  phoneNumber: '5145550123',
  notes: 'Updated notes',
};

describe('ownerArtistApi', () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it.each(['', '   '])(
    'loads all artists with search term "%s"',
    async searchTerm => {
      vi.mocked(apiClient.get).mockResolvedValue([artist]);

      const result = await ownerArtistApi.searchArtists(searchTerm);

      expect(result).toEqual([artist]);

      expect(apiClient.get).toHaveBeenCalledWith('/api/v2/artists', {
        signal: undefined,
      });
    }
  );

  it('loads artists without providing a search term', async () => {
    vi.mocked(apiClient.get).mockResolvedValue([artist]);

    expect(await ownerArtistApi.searchArtists()).toEqual([artist]);
  });

  it('trims and encodes search terms', async () => {
    vi.mocked(apiClient.get).mockResolvedValue([artist]);

    const signal = new AbortController().signal;

    const result = await ownerArtistApi.searchArtists(
      '  Emma Laurent  ',
      signal
    );

    expect(result).toEqual([artist]);

    expect(apiClient.get).toHaveBeenCalledWith(
      '/api/v2/artists?searchTerm=Emma+Laurent',
      { signal }
    );
  });

  it('retrieves the selected artist profile', async () => {
    vi.mocked(apiClient.get).mockResolvedValue(profile);

    const signal = new AbortController().signal;

    const result = await ownerArtistApi.getArtistProfile('1', signal);

    expect(result).toEqual(profile);

    expect(apiClient.get).toHaveBeenCalledWith(
      '/api/v2/artists/1/owner-profile',
      { signal }
    );
  });

  it('encodes artist identifiers', async () => {
    vi.mocked(apiClient.get).mockResolvedValue(profile);

    await ownerArtistApi.getArtistProfile('artist/1');

    expect(apiClient.get).toHaveBeenCalledWith(
      '/api/v2/artists/artist%2F1/owner-profile',
      { signal: undefined }
    );
  });

  it('updates artist contact information and notes', async () => {
    const updatedProfile = {
      artistId: '1',
      ...updateRequest,
    };

    vi.mocked(apiClient.put).mockResolvedValue(updatedProfile);

    const result = await ownerArtistApi.updateArtistProfile('1', updateRequest);

    expect(result).toEqual(updatedProfile);

    expect(apiClient.put).toHaveBeenCalledWith(
      '/api/v2/artists/1/owner-profile',
      updateRequest
    );
  });

  it('propagates API errors', async () => {
    const error = new Error('Request failed');

    vi.mocked(apiClient.get).mockRejectedValue(error);
    vi.mocked(apiClient.put).mockRejectedValue(error);

    await expect(ownerArtistApi.searchArtists()).rejects.toThrow(
      'Request failed'
    );

    await expect(ownerArtistApi.getArtistProfile('1')).rejects.toThrow(
      'Request failed'
    );

    await expect(
      ownerArtistApi.updateArtistProfile('1', updateRequest)
    ).rejects.toThrow('Request failed');
  });
});
