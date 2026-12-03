import { expect, test } from '@playwright/test';
import { LanguageSwitcher } from '../components/LanguageSwitcher';

// E1: US-12.1 Browse Services end to end (Table 8-12, p.126), against the
// Development seed data (3 active services, 1 inactive "Service retiré").

test('a visitor browses the catalogue in French, opens a service and switches to English', async ({
  page,
}) => {
  await page.goto('/services');

  await expect(page.locator('html')).toHaveAttribute('lang', 'fr');
  await expect(
    page.getByRole('heading', { level: 1, name: 'Nos services' })
  ).toBeVisible();

  const catalogue = page.getByRole('list', { name: 'Nos services' });
  await expect(catalogue.getByRole('listitem')).toHaveCount(3);
  await expect(catalogue).not.toContainText('Service retiré');

  await catalogue.getByRole('link', { name: 'Maquillage complet' }).click();

  await expect(page).toHaveURL(/\/services\/\d+$/);
  await expect(
    page.getByRole('heading', { level: 1, name: 'Maquillage complet' })
  ).toBeVisible();
  await expect(page.getByText(/^85,00\s\$$/)).toBeVisible();
  await expect(page.getByText('60 min')).toBeVisible();

  await new LanguageSwitcher(page).switchToEnglish();

  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(page.getByText('$85.00')).toBeVisible();

  await page
    .getByRole('contentinfo')
    .getByRole('link', { name: 'Services' })
    .click();

  await expect(
    page.getByRole('heading', { level: 1, name: 'Our services' })
  ).toBeVisible();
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
