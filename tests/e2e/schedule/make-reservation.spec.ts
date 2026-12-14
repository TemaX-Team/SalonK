import {
  test,
  expect,
  type Page,
  type Locator,
} from '@playwright/test';

import {
  artistLogin,
  ownerLogin,
  signIn,
  openInApp,
} from '../auth/signIn';

import { deleteTestReservation } from '../helpers/reservationCleanup';

const scheduleUrl = '/artist/schedule';

const reservationApi =
  /\/api\/v1\/reservations\/\d+$/;

const noteApi =
  /\/api\/v1\/reservations\/\d+\/\d+\/note$/;

const artistApi =
 /\/api\/v1\/artists\/authorized$/;;

const currentArtistApi =
  /\/api\/v1\/artists\/me$/;

const mobileViewport = {
  width: 390,
  height: 844,
};

const labels = {
  open: /make a reservation|faire une réservation/i,

  confirm:
    /confirm reservation|confirmer la réservation/i,

  chair: /^(chair|chaise)$/i,

  bed: /^(bed|lit)$/i,

  nextMonth: /next month|mois suivant/i,

  cancel: /^(cancel|annuler)$/i,

  saveNote: /save note|enregistrer la note/i,

  skipNote: /skip for now|passer cette étape/i,

  backToSchedule: /back to schedule|retour à l.horaire/i,

  confirmedTitle:
    /you're booked in|votre espace est réservé/i,

  noteSavedTitle:
    /all set for your appointment|tout est prêt pour votre rendez-vous/i,

  conflictTitle:
    /that space is no longer available|cet espace n'est plus disponible/i,

  chooseAnotherTime:
    /choose another time|choisir une autre heure/i,
};

async function openReservationModal(page: Page) {
  await openInApp(page, scheduleUrl);

  await expect(
    page.locator('.resource-calendar')
  ).toBeVisible();

  await page
    .getByRole('button', { name: labels.open })
    .click();

  const modal = page.getByRole('dialog');

  await expect(modal).toBeVisible();

  return modal;
}

async function selectAvailableSlot(
  modal: Locator,
  resource: 'Chair' | 'Bed' = 'Chair',
  duration = '60'
) {
  await modal
    .getByRole('button', {
      name: resource === 'Chair'
        ? labels.chair
        : labels.bed,
    })
    .click();

  await modal
    .locator('#sk-booking-duration')
    .selectOption(duration);

  // Use next month so dates are always in the future.
  await modal
    .getByRole('button', {
      name: labels.nextMonth,
    })
    .click();

  const availableDay = modal
    .locator('.sk-booking-day:not(:disabled)')
    .first();

  await expect(availableDay).toBeVisible({
    timeout: 15_000,
  });

  await availableDay.click();

  const availableTime = modal
    .locator('.sk-booking-time:not(:disabled)')
    .first();

  await expect(availableTime).toBeVisible();

  await availableTime.click();
}

async function selectOwnerArtist(modal: Locator) {
  const artistSelect =
    modal.locator('#sk-booking-artist');

  await expect(artistSelect).toBeEnabled();

  const firstArtist = artistSelect
    .locator('option:not([disabled])')
    .first();

  const artistId =
    await firstArtist.getAttribute('value');

  expect(artistId).toBeTruthy();

  await artistSelect.selectOption(artistId!);

  return Number(artistId);
}

test.describe('SLK-29 Make Reservation', () => {
  test.describe.configure({
    mode: 'default',
    timeout: 30_000,
  });
  const createdReservationIds = new Set<number>();

    test.beforeEach(() => {
    createdReservationIds.clear();
    });

    test.afterEach(() => {
    const errors: unknown[] = [];

    for (const reservationId of createdReservationIds) {
        try {
        deleteTestReservation(reservationId);
        } catch (error) {
        errors.push(error);
        }
    }

    createdReservationIds.clear();

    if (errors.length > 0) {
        throw new AggregateError(
        errors,
        'Failed to clean up test reservations.'
        );
    }
    });

  // ========================================
  // DESKTOP TEST 1
  // ========================================

  test('Artist creates a reservation and saves a note', async ({
    page,
  }) => {
    test.skip(
      !artistLogin.email || !artistLogin.password,
      'Artist credentials are missing.'
    );

    await signIn(page, artistLogin);

    const artistResponsePromise =
      page.waitForResponse(
        response =>
          currentArtistApi.test(response.url()) &&
          response.request().method() === 'GET',
        { timeout: 15_000 }
      );

    const modal = await openReservationModal(page);

    const artistResponse =
      await artistResponsePromise;

    expect(artistResponse.status()).toBe(200);

    const artist = await artistResponse.json();

    // Artists must not select another artist.
    await expect(
      modal.locator('#sk-booking-artist')
    ).toHaveCount(0);

    await selectAvailableSlot(modal, 'Chair');

    const responsePromise =
      page.waitForResponse(
        response =>
          reservationApi.test(response.url()) &&
          response.request().method() === 'POST',
        { timeout: 15_000 }
      );

    await modal
      .getByRole('button', {
        name: labels.confirm,
      })
      .click();

    const response = await responsePromise;
    if (response.status() === 201) {
        const created = await response.json();

        createdReservationIds.add(created.reservationId);
    }

    expect(response.status()).toBe(201);

    expect(new URL(response.url()).pathname).toBe(
      `/api/v1/reservations/${artist.artistId}`
    );

    expect(response.request().postDataJSON())
      .toMatchObject({
        resourceType: 0,
        durationMinutes: 60,
      });

    const reservation = await response.json();

    expect(reservation.reservationId)
      .toBeGreaterThan(0);

    await expect(
      modal.getByRole('heading', {
        name: labels.confirmedTitle,
      })
    ).toBeVisible();

    await expect(modal).toContainText(
      String(reservation.reservationId)
    );

    const note = 'Playwright reservation note';

    await modal
      .locator('#sk-booking-note')
      .fill(note);

    const noteResponsePromise =
      page.waitForResponse(
        response =>
          noteApi.test(response.url()) &&
          response.request().method() === 'PUT',
        { timeout: 15_000 }
      );

    await modal
      .getByRole('button', {
        name: labels.saveNote,
      })
      .click();

    const noteResponse =
      await noteResponsePromise;

    expect(noteResponse.status()).toBe(200);

    expect(new URL(noteResponse.url()).pathname)
      .toBe(
        `/api/v1/reservations/${artist.artistId}/${reservation.reservationId}/note`
      );

    expect(
      noteResponse.request().postDataJSON()
    ).toEqual({ note });

    await expect(
      modal.getByRole('heading', {
        name: labels.noteSavedTitle,
      })
    ).toBeVisible();

    await expect(modal).toContainText(note);

    await modal
      .getByRole('button', {
        name: labels.backToSchedule,
      })
      .click();

    await expect(modal).toHaveCount(0);

    await expect(
      page.locator('.resource-calendar')
    ).toBeVisible();
  });

  // ========================================
  // DESKTOP TEST 2
  // ========================================

  test('Owner creates a reservation for an artist', async ({
    page,
  }) => {
    test.skip(
      !ownerLogin.email || !ownerLogin.password,
      'Owner credentials are missing.'
    );

    await signIn(page, ownerLogin);

    const artistsResponsePromise =
      page.waitForResponse(
        response =>
          artistApi.test(response.url()) &&
          response.request().method() === 'GET',
        { timeout: 15_000 }
      );

    const modal = await openReservationModal(page);

    const artistsResponse =
      await artistsResponsePromise;

    expect(artistsResponse.status()).toBe(200);

    const artists = await artistsResponse.json();

    expect(artists.length).toBeGreaterThan(0);

    await selectAvailableSlot(modal, 'Bed');

    const confirm = modal.getByRole('button', {
      name: labels.confirm,
    });

    // Owner must choose an artist first.
    await expect(confirm).toBeDisabled();

    const artistId = await selectOwnerArtist(modal);

    await expect(confirm).toBeEnabled();

    const responsePromise =
      page.waitForResponse(
        response =>
          reservationApi.test(response.url()) &&
          response.request().method() === 'POST',
        { timeout: 15_000 }
      );

    await confirm.click();

    const response = await responsePromise;

    if (response.status() === 201) {
        const created = await response.json();

        createdReservationIds.add(created.reservationId);
        }

    expect(response.status()).toBe(201);

    expect(new URL(response.url()).pathname)
      .toBe(`/api/v1/reservations/${artistId}`);

    expect(response.request().postDataJSON())
      .toMatchObject({
        resourceType: 1,
        durationMinutes: 60,
      });

    await expect(
      modal.getByRole('heading', {
        name: labels.confirmedTitle,
      })
    ).toBeVisible();

    await modal
      .getByRole('button', {
        name: labels.skipNote,
      })
      .click();

    await expect(modal).toHaveCount(0);
  });

  // ========================================
  // DESKTOP TEST 3
  // ========================================

  test('Artist can recover from a reservation conflict', async ({
    page,
  }) => {
    test.skip(
      !artistLogin.email || !artistLogin.password,
      'Artist credentials are missing.'
    );

    await signIn(page, artistLogin);

    const modal = await openReservationModal(page);

    await selectAvailableSlot(modal, 'Chair');

    // Simulate another user taking the resource
    // immediately before confirmation.
    await page.route(reservationApi, async route => {
      if (route.request().method() !== 'POST') {
        await route.continue();
        return;
      }

      await route.fulfill({
        status: 409,
        contentType: 'application/json',
        body: JSON.stringify({
          code: 'NO_AVAILABLE_RESOURCES',
        }),
      });
    });

    const responsePromise =
      page.waitForResponse(
        response =>
          reservationApi.test(response.url()) &&
          response.request().method() === 'POST',
        { timeout: 15_000 }
      );

    await modal
      .getByRole('button', {
        name: labels.confirm,
      })
      .click();

    const response = await responsePromise;

    expect(response.status()).toBe(409);

    await expect(
      modal.getByRole('heading', {
        name: labels.conflictTitle,
      })
    ).toBeVisible();

    await expect(
      modal.locator('#sk-booking-note')
    ).toHaveCount(0);

    await modal
      .getByRole('button', {
        name: labels.chooseAnotherTime,
      })
      .click();

    await expect(
      modal.getByRole('heading', {
        name: labels.open,
      })
    ).toBeVisible();

    await expect(
      modal.getByRole('button', {
        name: labels.confirm,
      })
    ).toBeDisabled();

    await modal
      .getByRole('button', {
        name: labels.cancel,
      })
      .click();

    await expect(modal).toHaveCount(0);

    await page.unroute(reservationApi);
  });

  // ========================================
  // MOBILE TEST 1
  // ========================================

  test('Mobile artist can select a reservation and cancel', async ({
    page,
  }) => {
    test.skip(
      !artistLogin.email || !artistLogin.password,
      'Artist credentials are missing.'
    );

    await signIn(page, artistLogin);

    await page.setViewportSize(mobileViewport);

    const modal = await openReservationModal(page);

    const confirm = modal.getByRole('button', {
      name: labels.confirm,
    });

    await expect(confirm).toBeDisabled();

    await selectAvailableSlot(modal, 'Chair', '30');

    await expect(confirm).toBeEnabled();

    const bounds = await modal.boundingBox();

    expect(bounds).not.toBeNull();

    expect(bounds!.x).toBeGreaterThanOrEqual(0);

    expect(bounds!.x + bounds!.width)
      .toBeLessThanOrEqual(mobileViewport.width + 1);

    let reservationRequests = 0;

    page.on('request', request => {
      if (
        request.method() === 'POST' &&
        reservationApi.test(request.url())
      ) {
        reservationRequests++;
      }
    });

    await modal
      .getByRole('button', {
        name: labels.cancel,
      })
      .click();

    await expect(modal).toHaveCount(0);

    expect(reservationRequests).toBe(0);

    await expect(
      page.locator('.resource-calendar')
    ).toBeVisible();
  });

  // ========================================
  // MOBILE TEST 2
  // ========================================

  test('Mobile owner must select an artist before confirming', async ({
    page,
  }) => {
    test.skip(
      !ownerLogin.email || !ownerLogin.password,
      'Owner credentials are missing.'
    );

    await signIn(page, ownerLogin);

    await page.setViewportSize(mobileViewport);

    const modal = await openReservationModal(page);

    const artistSelect =
      modal.locator('#sk-booking-artist');

    await expect(artistSelect).toBeVisible();

    await selectAvailableSlot(modal, 'Bed', '30');

    const confirm = modal.getByRole('button', {
      name: labels.confirm,
    });

    await expect(confirm).toBeDisabled();

    const artistId = await selectOwnerArtist(modal);

    await expect(artistSelect).toHaveValue(
      String(artistId)
    );

    await expect(confirm).toBeEnabled();

    const bounds = await modal.boundingBox();

    expect(bounds).not.toBeNull();

    expect(bounds!.x).toBeGreaterThanOrEqual(0);

    expect(bounds!.x + bounds!.width)
      .toBeLessThanOrEqual(mobileViewport.width + 1);

    await modal
      .getByRole('button', {
        name: labels.cancel,
      })
      .click();

    await expect(modal).toHaveCount(0);
  });
});