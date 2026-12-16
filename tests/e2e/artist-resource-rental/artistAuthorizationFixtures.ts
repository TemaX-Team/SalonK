import type { Page } from '@playwright/test';

/**
 * SLK-64: fakes the owner's artist list, profiles and the authorization call, so
 * the tests never change the real artists' approval (other e2e tests sign in as them).
 * Nina is waiting for approval, Sam is approved.
 */
export async function mockArtistAuthorizationApi(page: Page) {
  const artists = [
    { artistId: '901', name: 'Nina Roy', email: 'nina@example.com', phoneNumber: '5145550111', notes: null, isAuthorized: false },
    { artistId: '902', name: 'Sam Tremblay', email: 'sam@example.com', phoneNumber: '5145550112', notes: null, isAuthorized: true },
  ];
  const sent: { artistId: string; isAuthorized: boolean }[] = [];

  await page.route(/\/api\/v[12]\/artists(?:\?.*)?$/, async route => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(artists.map(({ notes: _notes, ...summary }) => summary)),
    });
  });

  await page.route(/\/api\/v[12]\/artists\/[^/]+\/(owner-profile|authorization)$/, async route => {
    const segments = new URL(route.request().url()).pathname.split('/');
    const artist = artists.find(item => item.artistId === segments[segments.length - 2]);

    if (!artist) {
      await route.fulfill({ status: 404, contentType: 'application/json', body: '{"code":"ARTIST_PROFILE_NOT_FOUND"}' });
      return;
    }

    if (segments[segments.length - 1] === 'authorization') {
      const { isAuthorized } = route.request().postDataJSON() as { isAuthorized: boolean };
      artist.isAuthorized = isAuthorized;
      sent.push({ artistId: artist.artistId, isAuthorized });
    }

    await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(artist) });
  });

  return sent;
}

/** Makes the signed-in artist look not approved yet (GET /api/v1/artists/me answers 403). */
export async function mockArtistNotApproved(page: Page) {
  await page.route(/\/api\/v1\/artists\/me$/, route =>
    route.fulfill({ status: 403, contentType: 'application/json', body: '{"code":"ARTIST_NOT_AUTHORIZED"}' })
  );
}
