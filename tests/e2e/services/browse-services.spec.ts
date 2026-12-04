import { expect, test } from '@playwright/test';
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
  await expect(catalogue.getByRole('listitem')).toHaveCount(4);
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
    .getByRole('contentinfo')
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

test('an available service offers booking, which is announced as coming soon', async ({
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

  await expect(page).toHaveURL(/\/book\?serviceId=\d+$/);
  await expect(
    page.getByRole('heading', { level: 1, name: 'Prendre rendez-vous' })
  ).toBeVisible();
  await expect(
    page.getByRole('heading', { level: 2, name: 'Bientôt disponible' })
  ).toBeVisible();
});
