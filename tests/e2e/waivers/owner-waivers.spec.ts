import { test, expect, hasOwnerLogin } from '../owner/ownerDashboardFixtures';
import { clientLogin, openInApp, signIn } from '../auth/signIn';
import { LanguageSwitcher } from '../components/LanguageSwitcher';
import { mockSaveWaiver, OwnerWaiversPage, ownerWaiversUrl } from './ownerWaiversFixtures';

// Waivers end to end. Waivers are immutable: editing saves the next version and
// the history keeps every earlier one. The shared Development data has two
// sample waivers (DevelopmentDataSeeder), each at version 1.

test.describe('Waivers', () => {
  test('a signed-out visitor cannot open the owner Waivers page', async ({ page }) => {
    await page.goto(ownerWaiversUrl);

    await expect(page.getByRole('heading', { name: 'Accès refusé' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Ajouter une décharge' })).toHaveCount(0);
  });

  test('the API refuses to read or add waivers without signing in', async ({ request }) => {
    const list = await request.get('/api/v1/waivers');
    const add = await request.post('/api/v1/waivers', {
      data: { titleFr: 'Anonyme', titleEn: 'Anonymous', bodyFr: 'Texte', bodyEn: 'Text' },
    });

    expect(list.status()).toBe(401);
    expect(add.status()).toBe(401);
  });
});

test.describe('signed in as the owner', () => {
  // Needs E2E_OWNER_EMAIL / E2E_OWNER_PASSWORD; skipped when they are not set.
  test.skip(!hasOwnerLogin, 'Auth0 owner test credentials are not set.');
  test.describe.configure({ timeout: 90_000 });

  test('the owner opens Waivers from the sidebar and sees the sample waivers', async ({
    ownerDashboard,
    page,
  }) => {
    const waivers = new OwnerWaiversPage(page);

    await waivers.openFromSidebar(ownerDashboard);

    await expect(ownerDashboard.sidebarLink('Décharges')).toHaveAttribute('aria-current', 'page');
    await expect(waivers.card('Extensions de cils')).toContainText(/Version \d+ · mise à jour le/);
    await expect(waivers.card('Allergies et consentement')).toBeVisible();
  });

  test('the owner reads the history of a waiver', async ({ ownerDashboard, page }) => {
    const waivers = new OwnerWaiversPage(page);
    await waivers.openFromSidebar(ownerDashboard);
    const card = waivers.card('Allergies et consentement');

    const toggle = card.getByRole('button', { name: 'Historique' });
    await toggle.click();

    await expect(toggle).toHaveAttribute('aria-expanded', 'true');
    const history = card.getByRole('list', { name: 'Historique des versions' });
    await expect(history.getByRole('listitem').first()).toContainText('(actuelle)');
    await expect(history.getByText('Version 1', { exact: false }).last()).toBeVisible();
  });

  test('the owner adds a waiver and is told it cannot be changed afterwards', async ({
    ownerDashboard,
    page,
  }) => {
    const sent = await mockSaveWaiver(page);
    const waivers = new OwnerWaiversPage(page);
    await waivers.openFromSidebar(ownerDashboard);

    await waivers.addButton.click();
    const form = waivers.form('Nouvelle décharge');
    await expect(form.getByText(/chaque modification crée une nouvelle version/)).toBeVisible();
    await form.getByLabel(/^Titre \(français\)/).fill('Teinture des sourcils');
    await form.getByLabel(/^Titre \(anglais\)/).fill('Brow tint');
    await form.getByLabel(/^Texte \(français\)/).fill('Je comprends les risques de la teinture.');
    await form.getByLabel(/^Texte \(anglais\)/).fill('I understand the risks of tinting.');
    await form.getByRole('button', { name: 'Enregistrer la décharge' }).click();

    await expect(waivers.status()).toHaveText('La décharge « Teinture des sourcils » a été ajoutée.');
    await expect(waivers.card('Teinture des sourcils')).toBeVisible();
    expect(sent).toEqual([
      {
        url: '/api/v1/waivers',
        body: {
          titleFr: 'Teinture des sourcils',
          titleEn: 'Brow tint',
          bodyFr: 'Je comprends les risques de la teinture.',
          bodyEn: 'I understand the risks of tinting.',
        },
      },
    ]);
  });

  test('editing a waiver saves its next version', async ({ ownerDashboard, page }) => {
    const waivers = new OwnerWaiversPage(page);
    await waivers.openFromSidebar(ownerDashboard);
    const next = (await waivers.currentVersion('Allergies et consentement')) + 1;
    const sent = await mockSaveWaiver(page, { nextVersion: next });

    await waivers.card('Allergies et consentement').getByRole('button', { name: 'Modifier' }).click();
    const form = waivers.form('Modifier « Allergies et consentement »');
    await expect(form.getByText(new RegExp(`^Enregistrer crée la version ${next}\\.`))).toBeVisible();
    await expect(form.getByLabel(/^Titre \(français\)/)).toBeFocused();

    // Saving without a change is refused: clients would sign again for nothing.
    const save = form.getByRole('button', { name: `Enregistrer la version ${next}` });
    await save.click();
    await expect(page.getByRole('alert')).toContainText('Aucune modification');
    expect(sent).toHaveLength(0);

    await form.getByLabel(/^Texte \(français\)/).fill('Texte mis à jour.');
    await save.click();

    await expect(waivers.status()).toHaveText(
      `La version ${next} de « Allergies et consentement » a été enregistrée.`
    );
    expect(sent).toHaveLength(1);
    expect(sent[0].url).toMatch(/^\/api\/v1\/waivers\/\d+\/versions$/);
    expect(sent[0].body.bodyFr).toBe('Texte mis à jour.');
  });

  test('the Waivers page switches to English', async ({ ownerDashboard, page }) => {
    const waivers = new OwnerWaiversPage(page);
    await waivers.openFromSidebar(ownerDashboard);

    await new LanguageSwitcher(page).switchToEnglish();

    await expect(page.getByRole('list', { name: 'Current waivers' })).toContainText('Eyelash extensions');
    await expect(page.getByRole('button', { name: 'Add a waiver' })).toBeVisible();
  });
});

test.describe('signed in as a client', () => {
  test.skip(
    !clientLogin.email || !clientLogin.password,
    'Auth0 client test credentials are not set.'
  );
  test.describe.configure({ timeout: 90_000 });

  test('a client cannot open the owner Waivers page', async ({ page }) => {
    await signIn(page, clientLogin);
    await openInApp(page, ownerWaiversUrl);

    await expect(page.getByRole('heading', { name: 'Accès refusé' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Ajouter une décharge' })).toHaveCount(0);
  });
});
