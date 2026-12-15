
import { test, expect, type Page } from '@playwright/test';
import {
  artistLogin,
  ownerLogin,
  clientLogin,
  signIn,
  openInApp,
} from '../auth/signIn';

const scheduleUrl = '/artist/schedule';
const apiPath = /\/api\/v1\/reservations\/schedule\?/;

type Occupancy = {
  referenceId: number;
  source: 'Appointment' | 'Reservation';
  startTime: string;
  endTime: string;
  isMine?: boolean;
};

type Resource = {
  resourceId: number;
  resourceType: number | string;
  availabilityStatus: number | string;
  occupancies: Occupancy[];
};

function nextTuesday(): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Toronto',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());

  const date = new Date(`${parts}T12:00:00Z`);
  const days = (2 - date.getUTCDay() + 7) % 7;
  date.setUTCDate(date.getUTCDate() + days);

  return date.toISOString().slice(0, 10);
}



async function loadRealSchedule(
  page: Page
): Promise<Resource[]> {
  await openInApp(page, scheduleUrl);

  const calendar = page.locator(
    '.resource-calendar'
  );

  // Wait for the initial schedule request to finish.
  await expect(calendar).toBeVisible({
    timeout: 15_000,
  });

  const selectedDate = nextTuesday();

  const dateInput = page.locator(
    '.resource-schedule input[type="date"]'
  );

  await dateInput.fill(selectedDate);

  await expect(dateInput).toHaveValue(
    selectedDate
  );

  const refresh = page
    .locator('.resource-schedule')
    .getByRole('button', {
      name: /actualiser|refresh/i,
    });

  // Changing the date already triggers a request.
  // Wait until it has completed before refreshing.
  await expect(refresh).toBeEnabled({
    timeout: 15_000,
  });

  await expect(calendar).toBeVisible({
    timeout: 15_000,
  });

  const responsePromise = page
    .waitForResponse(response => {
      if (
        !apiPath.test(response.url()) ||
        response.request().method() !== 'GET'
      ) {
        return false;
      }

      const url = new URL(response.url());

      const start = url.searchParams.get('start');
      const end = url.searchParams.get('end');

      if (!start || !end) {
        return false;
      }

      const selected = new Date(
        `${selectedDate}T12:00:00Z`
      );

      return (
        new Date(start) <= selected &&
        selected < new Date(end)
      );
    }, {
      timeout: 15_000,
    })
    .then(async response => {
      expect(response.status()).toBe(200);

      return await response.json() as Resource[];
    });

  const [resources] = await Promise.all([
    responsePromise,
    refresh.click(),
  ]);

  await expect(calendar).toBeVisible({
    timeout: 15_000,
  });

  await expect(
    page.locator('.resource-schedule-error')
  ).toHaveCount(0);

  return resources;
}



test.describe('SLK-35 Artist resource schedule', () => {
  test.describe.configure({ mode: 'serial', timeout: 45_000 });

  test('Artist retrieves real Chair and Bed reservations', async ({
    page,
  }) => {
    test.skip(
      !artistLogin.email || !artistLogin.password,
      'Artist credentials are missing.',
    );

    await signIn(page, artistLogin);
    const resources = await loadRealSchedule(page);

    const chairs = resources.filter(
      resource =>
        resource.resourceType === 'Chair' ||
        resource.resourceType === 0,
    );

    const beds = resources.filter(
      resource =>
        resource.resourceType === 'Bed' ||
        resource.resourceType === 1,
    );

    expect(chairs.length).toBeGreaterThan(0);
    expect(beds.length).toBeGreaterThan(0);

    // Verify that the seeded reservations are returned.
    expect(
      chairs.flatMap(r => r.occupancies)
        .some(o => o.source === 'Reservation'),
    ).toBe(true);

    expect(
      beds.flatMap(r => r.occupancies)
        .some(o => o.source === 'Reservation'),
    ).toBe(true);

    // Chair and Bed occupancy are returned independently.
    expect(chairs[0].resourceId).not.toBe(beds[0].resourceId);

    await expect(
      page.locator('.resource-calendar'),
    ).toBeVisible();

    await expect(
      page.locator('.resource-schedule-error'),
    ).toHaveCount(0);
  });

  test('Artist can switch between English and French', async ({
    page,
  }) => {
    test.skip(
      !artistLogin.email || !artistLogin.password,
      'Artist credentials are missing.',
    );

    await signIn(page, artistLogin);
    await openInApp(page, scheduleUrl);

    await page.getByRole('button', {
      name: 'EN',
      exact: true,
    }).click();

    await expect(
      page.getByRole('heading', {
        name: 'Your space to create.',
      }),
    ).toBeVisible();

    await page.getByRole('button', {
      name: 'FR',
      exact: true,
    }).click();

    await expect(
      page.getByRole('heading', {
        name: 'Votre espace pour créer.',
      }),
    ).toBeVisible();
  });

  test('Owner can view the resource schedule', async ({ page }) => {
    test.skip(
      !ownerLogin.email || !ownerLogin.password,
      'Owner credentials are missing.',
    );

    await signIn(page, ownerLogin);
    const resources = await loadRealSchedule(page);

    expect(resources.length).toBeGreaterThan(0);

    await expect(
      page.locator('.resource-calendar'),
    ).toBeVisible();
  });

  test('Client cannot access the resource schedule', async ({
    page,
  }) => {
    test.skip(
      !clientLogin.email || !clientLogin.password,
      'Client credentials are missing.',
    );

    await signIn(page, clientLogin);
    await openInApp(page, scheduleUrl);

    await expect(
      page.getByRole('heading', {
        name: /accès refusé|access denied/i,
      }),
    ).toBeVisible();

    await expect(
      page.locator('.resource-calendar'),
    ).toHaveCount(0);
  });

  test('Signed-out visitors cannot view resources', async ({
    page,
  }) => {
    await page.goto(scheduleUrl);

    await expect(
      page.getByRole('heading', {
        name: /accès refusé|access denied/i,
      }),
    ).toBeVisible();

    await expect(
      page.locator('.resource-calendar'),
    ).toHaveCount(0);
  });


    test('Artist can identify their own reservations', async ({ page }) => {
    test.skip(
        !artistLogin.email || !artistLogin.password,
        'Artist credentials are missing.',
    );

    await signIn(page, artistLogin);

    const resources = await loadRealSchedule(page);

    const reservations = resources.flatMap(resource =>
        resource.occupancies.filter(
        occupancy => occupancy.source === 'Reservation',
        ),
    );

    expect(reservations.length).toBeGreaterThan(0);

    const myReservations = reservations.filter(
        occupancy => occupancy.isMine === true,
    );

    // Seeded Artist Cam must be linked to the Auth0 account.
    expect(myReservations.length).toBeGreaterThan(0);

    await expect(
        page.locator('.resource-calendar-event--mine').first(),
    ).toBeVisible();

    // Appointments are not Artist-owned reservations.
    expect(
        resources.flatMap(resource =>
        resource.occupancies.filter(
            occupancy =>
            occupancy.source === 'Appointment' &&
            occupancy.isMine === true,
        ),
        ),
    ).toHaveLength(0);
    });

});
