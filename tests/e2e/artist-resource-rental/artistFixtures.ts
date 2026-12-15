import type { Page } from '@playwright/test';

export const artistsUrl = '/owner/artists';

const initialArtists = [
    {
        artistId: '1',
        name: 'Charlotte Bouchard',
        email: 'charlotte@example.com',
        phoneNumber: '5145550104',
        notes: 'Prefers morning appointments.',
    },
    {
        artistId: '2',
        name: 'Emma Gagnon',
        email: 'emma@example.com',
        phoneNumber: '5145550102',
        notes: null,
    },
];

export async function mockArtistsApi(page: Page) {
    const artists = initialArtists.map(artist => ({
        ...artist,
    }));

    await page.route(
        /\/api\/v[12]\/artists(?:\?.*)?$/,
        async route => {
            const url = new URL(route.request().url());

            const search = (
                url.searchParams.get('searchTerm') ?? ''
            ).trim().toLowerCase();

            const results = artists
                .filter(artist =>
                    artist.name.toLowerCase().includes(search) ||
                    artist.email.toLowerCase().includes(search) ||
                    artist.phoneNumber.includes(search)
                )
                .map(artist => ({
                    artistId: artist.artistId,
                    name: artist.name,
                    email: artist.email,
                    phoneNumber: artist.phoneNumber,
                }));

            await route.fulfill({
                status: 200,
                contentType: 'application/json',
                body: JSON.stringify(results),
            });
        }
    );

    await page.route(
        /\/api\/v[12]\/artists\/[^/]+\/owner-profile$/,
        async route => {
            const url = new URL(route.request().url());

            const segments = url.pathname.split('/');
            const artistId = segments[segments.length - 2];

            const artist = artists.find(
                item => item.artistId === artistId
            );

            if (!artist) {
                await route.fulfill({
                    status: 404,
                    contentType: 'application/json',
                    body: JSON.stringify({
                        code: 'ARTIST_PROFILE_NOT_FOUND',
                    }),
                });

                return;
            }

            if (route.request().method() === 'PUT') {
                const updated = route.request().postDataJSON();

                Object.assign(artist, updated);
            }

            await route.fulfill({
                status: 200,
                contentType: 'application/json',
                body: JSON.stringify(artist),
            });
        }
    );
}