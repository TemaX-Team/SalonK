import { render, screen, within } from '@testing-library/react';
import { I18nextProvider } from 'react-i18next';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { routes } from '@/app/Router';
import { AuthContext, signedOut, type AuthState } from '@/auth/AuthContext';
import { ROLES, type Role } from '@/auth/roles';
import { expectNoAxeViolations } from '@/test/axe';
import { createTestI18n } from '@/test/i18nTestInstance';
import userEvent from '@testing-library/user-event';

// SLK-90: an Owner-only dashboard with a sidebar, in French and English.

function signedInAs(role: Role): AuthState {
  return {
    isLoading: false,
    isAuthenticated: true,
    role,
    getAccessToken: () => Promise.resolve('token'),
  };
}

async function renderApp(path: string, auth: AuthState, language = 'fr') {
  const i18n = await createTestI18n(language);
  const router = createMemoryRouter(routes, { initialEntries: [path] });

  return render(
    <I18nextProvider i18n={i18n}>
      <AuthContext.Provider value={auth}>
        <RouterProvider router={router} />
      </AuthContext.Provider>
    </I18nextProvider>
  );
}

describe('Owner dashboard', () => {
  it('shows the dashboard and its sidebar to the Owner, in French', async () => {
    await renderApp('/owner/dashboard', signedInAs(ROLES.Owner));

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Tableau de bord du propriétaire' })
    ).toBeInTheDocument();

    const sidebar = screen.getByRole('navigation', { name: 'Outils du propriétaire' });
    expect(
      within(sidebar).getByRole('link', { name: 'Aperçu du propriétaire' })
    ).toHaveAttribute('aria-current', 'page');
  });

    it('has a mobile menu button that opens the sidebar', async () => {
    const user = userEvent.setup();
    await renderApp('/owner/dashboard', signedInAs(ROLES.Owner));

    const toggle = await screen.findByRole('button', { name: 'Outils du propriétaire' });
    expect(toggle).toHaveAttribute('aria-expanded', 'false');

    await user.click(toggle);

    expect(toggle).toHaveAttribute('aria-expanded', 'true');
    expect(
      screen.getByRole('navigation', { name: 'Outils du propriétaire' })
    ).toHaveClass('is-open');
  });

  it('sends the Owner from /owner to the dashboard', async () => {
    await renderApp('/owner', signedInAs(ROLES.Owner));

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Tableau de bord du propriétaire' })
    ).toBeInTheDocument();

    
  });

    it('closes the mobile menu when a sidebar link is chosen', async () => {
    const user = userEvent.setup();
    await renderApp('/owner/dashboard', signedInAs(ROLES.Owner));

    const toggle = await screen.findByRole('button', { name: 'Outils du propriétaire' });
    await user.click(toggle);
    expect(toggle).toHaveAttribute('aria-expanded', 'true');

    const sidebar = screen.getByRole('navigation', { name: 'Outils du propriétaire' });
    await user.click(within(sidebar).getByRole('link', { name: 'Aperçu du propriétaire' }));

    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    expect(sidebar).not.toHaveClass('is-open');
  });

  it('shows the dashboard in English', async () => {
    await renderApp('/owner/dashboard', signedInAs(ROLES.Owner), 'en');

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Owner dashboard' })
    ).toBeInTheDocument();

    const sidebar = screen.getByRole('navigation', { name: 'Owner tools' });
    expect(
      within(sidebar).getByRole('link', { name: 'Owner Overview' })
    ).toHaveAttribute('aria-current', 'page');
  });

  it.each([ROLES.Client, ROLES.Artist])('denies the dashboard to %s', async role => {
    await renderApp('/owner/dashboard', signedInAs(role));

    // The test i18n instance now loads the auth namespace (SLK-27), so the
    // real French message is shown.
    expect(await screen.findByRole('alert')).toHaveTextContent(
      "Vous n'avez pas la permission d'accéder à cette page."
    );
    expect(
      screen.queryByRole('heading', { name: 'Tableau de bord du propriétaire' })
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole('navigation', { name: 'Outils du propriétaire' })
    ).not.toBeInTheDocument();
  });

  it('asks a signed-out visitor to sign in', async () => {
    await renderApp('/owner/dashboard', signedOut);

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Veuillez vous connecter pour accéder à cette page.'
    );
    expect(
      screen.queryByRole('heading', { name: 'Tableau de bord du propriétaire' })
    ).not.toBeInTheDocument();
  });

  it('has no WCAG 2.1 A/AA violations', async () => {
    const { container } = await renderApp('/owner/dashboard', signedInAs(ROLES.Owner));
    await screen.findByRole('heading', { level: 1, name: 'Tableau de bord du propriétaire' });

    await expectNoAxeViolations(container);
  });
});