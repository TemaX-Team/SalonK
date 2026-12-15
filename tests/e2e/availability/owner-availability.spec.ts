import { test, expect, hasOwnerLogin } from '../owner/ownerDashboardFixtures';
import {
  frenchDate,
  mockOverlapThenCreate,
  OwnerAvailabilityPage,
  ownerAvailabilityUrl,
  unusedFutureDate,
} from './ownerAvailabilityFixtures';

// OWN-SLK-34 Manage appointment availability, end to end. Blocking a date really
// saves it to the Development database, so each test removes what it adds.

test.describe('OWN-SLK-34 Manage appointment availability', () => {
  test('a signed-out visitor cannot open the Availability page', async ({ page }) => {
    await page.goto(ownerAvailabilityUrl);

    await expect(page.getByRole('heading', { name: 'Accès refusé' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Bloquer ces dates' })).toHaveCount(0);
  });

  test('the API refuses to block dates without signing in', async ({ request }) => {
    const response = await request.post('/api/v1/blocked-periods', {
      data: { startDate: '2040-01-02' },
    });

    expect(response.status()).toBe(401);
  });
});

test.describe('signed in as the owner', () => {
  test.skip(!hasOwnerLogin, 'Auth0 owner test credentials are not set.');
  test.describe.configure({ timeout: 90_000 });

  // AC1, AC3 (list), AC5: block a range, see it listed, remove it.
  test('the owner blocks a date range, sees it in the list and removes it', async ({
    ownerDashboard,
    page,
  }) => {
    const availability = new OwnerAvailabilityPage(page);
    await availability.openFromSidebar(ownerDashboard);
    await expect(ownerDashboard.sidebarLink('Disponibilités')).toHaveAttribute('aria-current', 'page');

    const start = unusedFutureDate();
    const end = new Date(Date.parse(`${start}T00:00:00Z`) + 2 * 86_400_000).toISOString().slice(0, 10);
    const dates = `du ${frenchDate(start)} au ${frenchDate(end)}`;

    await availability.startDate.fill(start);
    await availability.endDate.fill(end);
    await availability.reason.fill('Test e2e');
    await availability.blockButton.click();

    await expect(availability.status).toHaveText(`Dates bloquées : ${dates}.`);
    await expect(availability.removeButton(dates)).toBeVisible();
    await expect(availability.list).toContainText('Test e2e');

    // Still there after leaving and coming back: it was saved (the list is loaded again).
    await ownerDashboard.sidebarLink(/^(Aperçu du propriétaire|Owner Overview)$/).click();
    await availability.openFromSidebar(ownerDashboard);
    await expect(availability.removeButton(dates)).toBeVisible();

    await availability.removeButton(dates).click();
    await expect(availability.status).toContainText('Le blocage a été retiré.');
    await expect(availability.removeButton(dates)).toHaveCount(0);
  });

  // AC6: past dates are explained and nothing is sent.
  test('a past date is explained and nothing is sent', async ({ ownerDashboard, page }) => {
    const availability = new OwnerAvailabilityPage(page);
    await availability.openFromSidebar(ownerDashboard);
    let posted = false;
    page.on('request', request => {
      if (request.method() === 'POST' && request.url().includes('/api/v1/blocked-periods')) posted = true;
    });

    await availability.startDate.fill('2020-01-10');
    await availability.blockButton.click();

    await expect(availability.startDate).toHaveAccessibleDescription('Choisissez une date à partir de demain.');
    expect(posted).toBe(false);
  });

  // AC4: appointments in the period -> warning; blocked only after confirming; never cancelled.
  test('appointments in the period are shown first and the owner confirms', async ({
    ownerDashboard,
    page,
  }) => {
    const start = unusedFutureDate();
    const sent = await mockOverlapThenCreate(page, start);
    const availability = new OwnerAvailabilityPage(page);
    await availability.openFromSidebar(ownerDashboard);

    await availability.startDate.fill(start);
    await availability.blockButton.click();

    const warning = page.getByRole('heading', { name: '1 rendez-vous tombe pendant ces dates' });
    await expect(warning).toBeFocused();
    await expect(page.getByRole('list', { name: '1 rendez-vous tombe pendant ces dates' })).toContainText(
      'Maria Test'
    );
    await expect(page.getByText(/Ils ne seront pas annulés/)).toBeVisible();

    await page.getByRole('button', { name: 'Bloquer quand même' }).click();

    await expect(availability.status).toContainText('1 rendez-vous est toujours prévu pendant ces dates');
    expect(sent.map(body => body.confirmOverlap)).toEqual([false, true]);
  });
});
