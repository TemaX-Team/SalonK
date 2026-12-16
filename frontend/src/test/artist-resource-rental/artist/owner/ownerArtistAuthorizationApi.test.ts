import { afterEach, describe, expect, it, vi } from 'vitest';
import { ownerArtistApi } from '@/pages/artist-resource-rental/artist/owner/ownerArtistApi';

// SLK-64: the owner's call to approve or remove the approval of an artist.

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('ownerArtistApi.setArtistAuthorization', () => {
  it.each([true, false])('sends PUT /api/v2/artists/{id}/authorization with isAuthorized=%s', async value => {
    const body = { artistId: '7', name: 'Nina Roy', email: null, phoneNumber: '', notes: null, isAuthorized: value };
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify(body), { status: 200, headers: { 'Content-Type': 'application/json' } })
    );
    vi.stubGlobal('fetch', fetchMock);

    await expect(ownerArtistApi.setArtistAuthorization('7', value)).resolves.toEqual(body);

    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe('/api/v2/artists/7/authorization');
    expect(init.method).toBe('PUT');
    expect(JSON.parse(init.body)).toEqual({ isAuthorized: value });
  });

  it('fails on an HTTP error', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('{}', { status: 404 })));

    await expect(ownerArtistApi.setArtistAuthorization('999', true)).rejects.toThrow();
  });
});
