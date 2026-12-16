import { test, expect, hasOwnerLogin } from '../owner/ownerDashboardFixtures';
import { clientLogin, openInApp, signIn } from '../auth/signIn';
import { LanguageSwitcher } from '../components/LanguageSwitcher';
import { mockCreateService, OwnerServicesPage, ownerServicesUrl } from './ownerServicesFixtures';

// OWN-SLK-73 Add service, end to end. The catalogue is the shared Development data
// (DevelopmentDataSeeder: 4 available services and 1 unavailable one).

test.describe('OWN-SLK-73 Add service', () => {
  test('a signed-out visitor cannot open the owner Services page', async ({ page }) => {
    await page.goto(ownerServicesUrl);

    await expect(page.getByRole('heading', { name: 'Accès refusé' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Ajouter un service' })).toHaveCount(0);
  });

  test('the API refuses to create a service without signing in', async ({ request }) => {
    const response = await request.post('/api/v1/services', {
      data: { nameFr: 'Anonyme', nameEn: 'Anonymous', duration: 60, price: 10, resourcesNeeded: [] },
    });

    expect(response.status()).toBe(401);
  });
});

test.describe('signed in as the owner', () => {
  // Needs E2E_OWNER_EMAIL / E2E_OWNER_PASSWORD; skipped when they are not set.
  test.skip(!hasOwnerLogin, 'Auth0 owner test credentials are not set.');
  test.describe.configure({ timeout: 90_000 });

  test('the owner opens Services from the sidebar and sees the catalogue', async ({
    ownerDashboard,
    page,
  }) => {
    const services = new OwnerServicesPage(page);

    await services.openFromSidebar(ownerDashboard);

    await expect(ownerDashboard.sidebarLink('Services')).toHaveAttribute('aria-current', 'page');
    // The shared Development data may hold services added by hand, so this checks the
    // seeded ones are listed rather than an exact count.
    for (const name of ['Maquillage', 'Manucure', 'Extensions de cils', 'Coiffure']) {
      await expect(services.card(name)).toBeVisible();
    }
    // OWN-SLK-75: the owner also sees the deactivated service, marked as such.
    await expect(services.card('Service retiré')).toContainText('Désactivé');
  });

  test('the owner adds a service and it appears in the list', async ({ ownerDashboard, page }) => {
    const sent = await mockCreateService(page);
    const services = new OwnerServicesPage(page);
    await services.openFromSidebar(ownerDashboard);

    await services.openForm();
    await expect(
      services.form.getByText("Par tranches de 15 minutes (15, 30, 45…), jusqu'à 1440.")
    ).toBeVisible();
    await services.field(/^Nom \(français\)/).fill('Restructuration des sourcils');
    await services.field(/^Nom \(anglais\)/).fill('Brow shaping');
    await services.field(/^Description \(anglais\)/).fill('Shape and tint');
    await services.field(/^Durée \(minutes\)/).fill('45');
    await services.field(/^Prix \(\$\)/).fill('35,50');
    await services.form.getByRole('checkbox', { name: 'Chaise' }).check();
    await services.save();

    await expect(page.locator('.owner-services').getByRole('status')).toHaveText(
      'Le service « Restructuration des sourcils » a été ajouté.'
    );
    await expect(services.list).toContainText('Restructuration des sourcils');
    await expect(services.form).toHaveCount(0);
    expect(sent).toEqual([
      {
        nameFr: 'Restructuration des sourcils',
        nameEn: 'Brow shaping',
        descriptionFr: null,
        descriptionEn: 'Shape and tint',
        duration: 45,
        price: 35.5,
        resourcesNeeded: [0],
        waiverIds: [],
      },
    ]);
  });

  test('a duration that is not in 15-minute steps is explained and nothing is sent', async ({
    ownerDashboard,
    page,
  }) => {
    const sent = await mockCreateService(page);
    const services = new OwnerServicesPage(page);
    await services.openFromSidebar(ownerDashboard);

    await services.openForm();
    await services.field(/^Nom \(français\)/).fill('Essai');
    await services.field(/^Nom \(anglais\)/).fill('Test');
    await services.field(/^Durée \(minutes\)/).fill('50');
    await services.field(/^Prix \(\$\)/).fill('20');
    await services.save();

    await expect(services.field(/^Durée \(minutes\)/)).toHaveAttribute('aria-invalid', 'true');
    await expect(
      services.form.getByText('Entrez une durée par tranches de 15 minutes, entre 15 et 1440 minutes.')
    ).toBeVisible();
    expect(sent).toHaveLength(0);
  });

  test('the photo button is shown as coming soon', async ({ ownerDashboard, page }) => {
    const services = new OwnerServicesPage(page);
    await services.openFromSidebar(ownerDashboard);
    await services.openForm();

    await expect(
      services.form.getByRole('button', { name: 'Ajouter une photo' })
    ).toHaveAttribute('aria-disabled', 'true');
  });

  // Assign waiver to service: the seeded waivers (DevelopmentDataSeeder) can be required.
  test('the owner chooses the waivers a new service requires', async ({ ownerDashboard, page }) => {
    const sent = await mockCreateService(page);
    const services = new OwnerServicesPage(page);
    await services.openFromSidebar(ownerDashboard);
    await services.openForm();
    await services.field(/^Nom \(français\)/).fill('Rehaussement de cils');
    await services.field(/^Nom \(anglais\)/).fill('Lash lift');
    await services.field(/^Durée \(minutes\)/).fill('60');
    await services.field(/^Prix \(\$\)/).fill('75');

    await services.form.getByRole('checkbox', { name: 'Ce service nécessite une décharge' }).check();
    const choices = services.form.getByRole('group', { name: 'Décharges à faire signer' });
    await expect(choices.getByRole('checkbox', { name: 'Extensions de cils' })).toBeVisible();
    await expect(choices.getByRole('checkbox', { name: 'Allergies et consentement' })).toBeVisible();

    await services.save();
    await expect(services.form.getByText('Choisissez au moins une décharge.')).toBeVisible();
    expect(sent).toHaveLength(0);

    await choices.getByRole('checkbox', { name: 'Extensions de cils' }).check();
    await services.save();

    await expect(page.locator('.owner-services').getByRole('status')).toHaveText(
      'Le service « Rehaussement de cils » a été ajouté.'
    );
    expect(sent).toHaveLength(1);
    expect(sent[0].waiverIds).toEqual([expect.any(Number)]);
  });

  test('the Services page switches to English', async ({ ownerDashboard, page }) => {
    const services = new OwnerServicesPage(page);
    await services.openFromSidebar(ownerDashboard);

    await new LanguageSwitcher(page).switchToEnglish();

    await expect(page.getByRole('list', { name: 'Current services' })).toContainText('Makeup');
    await expect(page.getByRole('button', { name: 'Add a service' })).toBeVisible();
  });
});

test.describe('signed in as a client', () => {
  test.skip(
    !clientLogin.email || !clientLogin.password,
    'Auth0 client test credentials are not set.'
  );
  test.describe.configure({ timeout: 90_000 });

  test('a client cannot open the owner Services page', async ({ page }) => {
    await signIn(page, clientLogin);
    await openInApp(page, ownerServicesUrl);

    await expect(page.getByRole('heading', { name: 'Accès refusé' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Ajouter un service' })).toHaveCount(0);
  });
});
