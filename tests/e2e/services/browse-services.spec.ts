import { expect, test, type Page } from '@playwright/test';
import { LanguageSwitcher } from '../components/LanguageSwitcher';

// E1: US-12.1 Browse Services end to end (Table 8-12, p.126), against the shared
// Development data (DevelopmentDataSeeder: 4 available bilingual services and
// 1 unavailable one, "Service retiré" / "Retired service").

test('a visitor browses the catalogue in French, opens a service and switches to English', async ({
  page,
}) => {
  await page.goto('/services');

  await expect(page.locator('html')).toHaveAttribute('lang', 'fr');
  await expect(
    page.getByRole('heading', { level: 1, name: 'Services' })
  ).toBeVisible();

  const catalogue = page.getByRole('list', { name: 'Services' });
  // The shared Development data may hold services added by hand, so this checks the
  // seeded ones are listed rather than an exact count.
  for (const name of ['Maquillage', 'Manucure', 'Extensions de cils', 'Coiffure']) {
    await expect(catalogue.getByRole('link', { name, exact: true })).toBeVisible();
  }
  await expect(catalogue).not.toContainText('Service retiré');

  await catalogue.getByRole('link', { name: 'Maquillage', exact: true }).click();

  await expect(page).toHaveURL(/\/services\/\d+$/);
  await expect(
    page.getByRole('heading', { level: 1, name: 'Maquillage' })
  ).toBeVisible();
  await expect(page.getByText(/^85,00\s\$$/)).toBeVisible();
  await expect(page.getByText('60 min')).toBeVisible();

  await new LanguageSwitcher(page).switchToEnglish();

  // The service itself is now shown in English too (approved bilingual change).
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(
    page.getByRole('heading', { level: 1, name: 'Makeup' })
  ).toBeVisible();
  await expect(page.getByText('$85.00')).toBeVisible();

  await page
    .getByRole('banner')
    .getByRole('link', { name: 'Services' })
    .click();

  await expect(
    page.getByText('Browse every makeup, lash and brow service with prices.')
  ).toBeVisible();
  const englishCatalogue = page.getByRole('list', { name: 'Services' });
  await expect(
    englishCatalogue.getByRole('link', { name: 'Eyelash Extensions' })
  ).toBeVisible();
  await expect(englishCatalogue).not.toContainText('Retired service');
});

test('a service that is not available cannot be opened for booking', async ({
  page,
}) => {
  await page.goto('/services/999999');

  await expect(
    page.getByRole('heading', { level: 1, name: 'Service non disponible' })
  ).toBeVisible();
  await expect(
    page.getByRole('link', { name: 'Retour aux services' })
  ).toBeVisible();
});

test('an available service offers booking, which needs a client account', async ({
  page,
}) => {
  await page.goto('/services');
  await page
    .getByRole('list', { name: 'Services' })
    .getByRole('link', { name: 'Maquillage', exact: true })
    .click();

  // Scoped to the page content: the navbar and footer also have a booking tab.
  await page
    .getByRole('main')
    .getByRole('link', { name: 'Prendre rendez-vous' })
    .click();

  // SLK-27: /book is the booking page; a visitor is invited to create an account.
  await expect(page).toHaveURL(/\/book\?serviceId=\d+$/);
  await expect(
    page.getByRole('main').getByRole('button', { name: 'Créer un compte' })
  ).toBeVisible();
});

// PR #10 review (approved by the user): the details sit beside a picture
// placeholder on wide screens and below it on phones, without sideways scrolling.
async function openMakeupDetails(page: Page) {
  await page.goto('/services');
  await page
    .getByRole('list', { name: 'Services' })
    .getByRole('link', { name: 'Maquillage', exact: true })
    .click();
  const heading = page.getByRole('heading', { level: 1, name: 'Maquillage' });
  await expect(heading).toBeVisible();
  return {
    heading,
    placeholder: page.getByTestId('service-picture-placeholder'),
  };
}

test('on a wide screen the service details sit beside its picture placeholder', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  const { heading, placeholder } = await openMakeupDetails(page);

  const picture = (await placeholder.boundingBox())!;
  const title = (await heading.boundingBox())!;
  expect(picture.width).toBeGreaterThan(200);
  expect(picture.x + picture.width).toBeLessThanOrEqual(title.x);
  expect(Math.abs(picture.y - title.y)).toBeLessThan(picture.height);
});

test('on a phone the picture placeholder sits above the details and nothing scrolls sideways', async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 812 });
  const { heading, placeholder } = await openMakeupDetails(page);

  const picture = (await placeholder.boundingBox())!;
  const title = (await heading.boundingBox())!;
  expect(picture.y + picture.height).toBeLessThanOrEqual(title.y);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth
    )
  ).toBe(true);
});
