import { test, expect, hasOwnerLogin } from '../owner/ownerDashboardFixtures';
import { clientLogin, openInApp, signIn } from '../auth/signIn';
import { LanguageSwitcher } from '../components/LanguageSwitcher';
import { mockServiceChanges, OwnerServicesPage } from './ownerServicesFixtures';

// OWN-SLK-75 Edit and deactivate a service, end to end. The catalogue is the
// shared Development data (DevelopmentDataSeeder: 4 available services and the
// deactivated "Service retiré"). Changes are faked (mockServiceChanges) so the
// shared data stays the same; the API's own rules are covered by EditServiceApiTests.

test.describe('OWN-SLK-75 Edit and deactivate a service', () => {
  test('the API refuses every Owner action without signing in, and changes nothing', async ({
    request,
  }) => {
    const responses = await Promise.all([
      request.get('/api/v1/services/manage'),
      request.put('/api/v1/services/1', {
        data: { nameFr: 'Piraté', nameEn: 'Hacked', duration: 60, price: 1, resourcesNeeded: [] },
      }),
      request.post('/api/v1/services/1/deactivate'),
      request.post('/api/v1/services/1/reactivate'),
      request.get('/api/v1/services/1/active-appointments'),
    ]);

    expect(responses.map(response => response.status())).toEqual([401, 401, 401, 401, 401]);
    const catalogue = await (await request.get('/api/v1/services')).json();
    expect(catalogue.map((service: { nameFr: string }) => service.nameFr)).not.toContain('Piraté');
  });

  // AC: deactivated services cannot be viewed or booked by clients.
  test('a visitor never sees the deactivated service', async ({ page, request }) => {
    await page.goto('/services');

    const catalogue = page.getByRole('list', { name: 'Services' });
    await expect(catalogue.getByRole('link', { name: 'Maquillage', exact: true })).toBeVisible();
    await expect(catalogue).not.toContainText('Service retiré');

    const all = await (await request.get('/api/v1/services')).json();
    expect(all.map((service: { nameFr: string }) => service.nameFr)).not.toContain('Service retiré');
  });
});

test.describe('signed in as the owner', () => {
  // Needs E2E_OWNER_EMAIL / E2E_OWNER_PASSWORD; skipped when they are not set.
  test.skip(!hasOwnerLogin, 'Auth0 owner test credentials are not set.');
  test.describe.configure({ timeout: 90_000 });

  // AC: the owner can edit a service, and the new information displays on it.
  test('the owner edits a service in a window and sees the new information', async ({
    ownerDashboard,
    page,
  }) => {
    const sent = await mockServiceChanges(page);
    const services = new OwnerServicesPage(page);
    await services.openFromSidebar(ownerDashboard);

    await services.card('Maquillage').getByRole('button', { name: 'Modifier' }).click();
    const dialog = services.dialog();
    await expect(dialog).toHaveAccessibleName('Modifier « Maquillage »');
    await expect(dialog.getByLabel(/^Nom \(français\)/)).toHaveValue('Maquillage');
    await expect(dialog.getByLabel(/^Nom \(français\)/)).toBeFocused();
    await expect(dialog.getByLabel(/^Durée \(minutes\)/)).toHaveValue('60');
    await expect(dialog.getByLabel(/^Prix \(\$\)/)).toHaveValue('85');

    await dialog.getByLabel(/^Durée \(minutes\)/).fill('75');
    await dialog.getByLabel(/^Prix \(\$\)/).fill('95,50');
    await dialog.getByRole('button', { name: 'Enregistrer les modifications' }).click();

    await expect(services.status()).toHaveText('Le service « Maquillage » a été modifié.');
    await expect(dialog).toHaveCount(0);
    const card = services.card('Maquillage');
    await expect(card).toContainText('75 min');
    await expect(card).toContainText(/95,50\s\$/);
    expect(sent).toHaveLength(1);
    expect(sent[0].method).toBe('PUT');
    expect(sent[0].url).toMatch(/^\/api\/v1\/services\/\d+$/);
    expect(sent[0].body).toMatchObject({ nameFr: 'Maquillage', nameEn: 'Makeup', duration: 75, price: 95.5 });
  });

  test('an invalid edit is explained and nothing is sent', async ({ ownerDashboard, page }) => {
    const sent = await mockServiceChanges(page);
    const services = new OwnerServicesPage(page);
    await services.openFromSidebar(ownerDashboard);

    await services.card('Coiffure').getByRole('button', { name: 'Modifier' }).click();
    const dialog = services.dialog();
    await dialog.getByLabel(/^Nom \(anglais\)/).fill('');
    await dialog.getByRole('button', { name: 'Enregistrer les modifications' }).click();

    await expect(dialog.getByLabel(/^Nom \(anglais\)/)).toHaveAttribute('aria-invalid', 'true');
    await expect(dialog.getByLabel(/^Nom \(anglais\)/)).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(dialog).toHaveCount(0);
    await expect(services.card('Coiffure').getByRole('button', { name: 'Modifier' })).toBeFocused();
    expect(sent).toHaveLength(0);
  });

  // AC: the edit service window is localized.
  test('the edit window is in English after switching language', async ({ ownerDashboard, page }) => {
    const services = new OwnerServicesPage(page);
    await services.openFromSidebar(ownerDashboard);
    await new LanguageSwitcher(page).switchToEnglish();

    await services.card('Makeup').getByRole('button', { name: 'Edit' }).click();

    const dialog = services.dialog();
    await expect(dialog).toHaveAccessibleName('Edit “Makeup”');
    await expect(dialog.getByLabel(/^Name \(English\)/)).toHaveValue('Makeup');
    await expect(dialog.getByRole('button', { name: 'Save changes' })).toBeVisible();
    await expect(dialog.getByRole('button', { name: 'Cancel' })).toBeVisible();
  });

  // Deactivating keeps the appointments, and tells the owner which ones use the service.
  test('the owner sees the appointments that use a service, then deactivates it', async ({
    ownerDashboard,
    page,
  }) => {
    const sent = await mockServiceChanges(page, {
      activeAppointments: [
        {
          appointmentId: 4242,
          startTime: '2027-01-12T15:00:00+00:00',
          endTime: '2027-01-12T16:00:00+00:00',
          clientName: 'Maria Garcia',
          services: [{ serviceId: 1, nameFr: 'Manucure', nameEn: 'Manicure' }],
        },
      ],
    });
    const services = new OwnerServicesPage(page);
    await services.openFromSidebar(ownerDashboard);

    await services.card('Manucure').getByRole('button', { name: 'Désactiver' }).click();
    const dialog = services.dialog();
    await expect(dialog).toHaveAccessibleName('Désactiver « Manucure » ?');
    await expect(dialog.getByText('1 rendez-vous à venir utilise ce service. Il ne sera pas annulé :')).toBeVisible();
    await expect(dialog.getByRole('link', { name: /12 janvier 2027/ })).toHaveAttribute(
      'href',
      '/owner/schedule/appointments/4242'
    );
    await expect(dialog).toContainText('Maria Garcia');

    await dialog.getByRole('button', { name: 'Désactiver le service' }).click();

    await expect(services.status()).toHaveText(
      "Le service « Manucure » a été désactivé. 1 rendez-vous à venir l'utilise encore."
    );
    await expect(services.card('Manucure')).toContainText('Désactivé');
    await expect(services.card('Manucure').getByRole('button', { name: 'Réactiver' })).toBeFocused();
    expect(sent).toEqual([{ method: 'POST', url: expect.stringMatching(/^\/api\/v1\/services\/\d+\/deactivate$/) }]);
  });

  test('the owner reactivates the deactivated service', async ({ ownerDashboard, page }) => {
    const sent = await mockServiceChanges(page);
    const services = new OwnerServicesPage(page);
    await services.openFromSidebar(ownerDashboard);

    const retired = services.card('Service retiré');
    await expect(retired).toContainText('Désactivé');
    await retired.getByRole('button', { name: 'Réactiver' }).click();

    await expect(services.status()).toHaveText('Le service « Service retiré » a été réactivé.');
    await expect(retired).not.toContainText('Désactivé');
    expect(sent).toEqual([{ method: 'POST', url: expect.stringMatching(/^\/api\/v1\/services\/\d+\/reactivate$/) }]);
  });
});

test.describe('signed in as a client', () => {
  test.skip(
    !clientLogin.email || !clientLogin.password,
    'Auth0 client test credentials are not set.'
  );
  test.describe.configure({ timeout: 90_000 });

  // AC: the edited service can be chosen when booking. The catalogue answers as
  // if the owner had made Maquillage 75 minutes long; nothing is changed.
  test('a client books from the edited catalogue and never sees the deactivated service', async ({
    page,
  }) => {
    await page.route(/\/api\/v1\/services$/, async route => {
      if (route.request().method() !== 'GET') {
        await route.continue();
        return;
      }
      const response = await route.fetch();
      const catalogue = (await response.json()) as { nameFr: string; duration: number }[];
      await route.fulfill({
        response,
        json: catalogue.map(service =>
          service.nameFr === 'Maquillage'
            ? { ...service, nameFr: 'Maquillage soirée', duration: 75 }
            : service
        ),
      });
    });

    await signIn(page, clientLogin);
    await openInApp(page, '/book');

    const main = page.getByRole('main');
    const edited = main.getByRole('checkbox', { name: /Maquillage soirée/ });
    await expect(edited).toBeVisible();
    await expect(main.getByRole('checkbox', { name: /Service retiré/ })).toHaveCount(0);
    await edited.check();
    await expect(main.getByText(/1 service · 75 min ·/)).toBeVisible();
  });
});
