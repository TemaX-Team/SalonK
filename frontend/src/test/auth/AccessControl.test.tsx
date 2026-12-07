import type { ReactNode } from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { AuthContext, signedOut, type AuthState } from '@/auth/AuthContext';
import { RequireRole } from '@/auth/RequireRole';
import { Can } from '@/auth/Can';
import { ROLES, type Role } from '@/auth/roles';

vi.mock('react-i18next', () => ({
  useTranslation: vi.fn(),
}));

function signedInAs(role: Role): AuthState {
  return {
    isLoading: false,
    isAuthenticated: true,
    role,
    getAccessToken: () => Promise.resolve('token'),
  };
}

function renderWith(auth: AuthState, ui: ReactNode) {
  return render(
    <MemoryRouter>
      <AuthContext.Provider value={auth}>{ui}</AuthContext.Provider>
    </MemoryRouter>
  );
}

const guarded = (
  <RequireRole roles={[ROLES.Client]}>
    <p>client content</p>
  </RequireRole>
);

describe('access control', () => {
  beforeEach(() => {
    vi.mocked(useTranslation).mockReturnValue({
      t: (key: string) => key,
      i18n: { language: 'fr' },
    } as unknown as ReturnType<typeof useTranslation>);
  });

  it('shows client pages to a client', () => {
    renderWith(signedInAs(ROLES.Client), guarded);

    expect(screen.getByText('client content')).toBeInTheDocument();
  });

  it('asks a signed-out visitor to sign in', () => {
    renderWith(signedOut, guarded);

    expect(screen.queryByText('client content')).not.toBeInTheDocument();
    expect(screen.getByRole('alert')).toHaveTextContent(
      'accessDenied.notSignedIn'
    );
  });

  it.each([ROLES.Owner, ROLES.Artist])('denies client pages to %s', role => {
    renderWith(signedInAs(role), guarded);

    expect(screen.queryByText('client content')).not.toBeInTheDocument();
    expect(screen.getByRole('alert')).toHaveTextContent(
      'accessDenied.forbidden'
    );
  });

  it('shows a loading state while the login is being checked', () => {
    renderWith({ ...signedOut, isLoading: true }, guarded);

    expect(screen.getByRole('status')).toHaveTextContent('loading');
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('hides Owner-only actions from a client', () => {
    renderWith(
      signedInAs(ROLES.Client),
      <Can permission="viewSalonSchedule" fallback={<span>hidden</span>}>
        <button type="button">Salon schedule</button>
      </Can>
    );

    expect(
      screen.queryByRole('button', { name: 'Salon schedule' })
    ).not.toBeInTheDocument();
    expect(screen.getByText('hidden')).toBeInTheDocument();
  });

  it('shows client actions to a client', () => {
    renderWith(
      signedInAs(ROLES.Client),
      <Can permission="viewOwnSchedule">
        <button type="button">My appointments</button>
      </Can>
    );

    expect(
      screen.getByRole('button', { name: 'My appointments' })
    ).toBeInTheDocument();
  });

  const ownerGuarded = (
    <RequireRole roles={[ROLES.Owner]}>
      <p>owner content</p>
    </RequireRole>
  );

  it('shows Owner pages to the Owner', () => {
    renderWith(signedInAs(ROLES.Owner), ownerGuarded);

    expect(screen.getByText('owner content')).toBeInTheDocument();
  });

  it.each([ROLES.Client, ROLES.Artist])('denies Owner pages to %s', role => {
    renderWith(signedInAs(role), ownerGuarded);

    expect(screen.queryByText('owner content')).not.toBeInTheDocument();
    expect(screen.getByRole('alert')).toHaveTextContent(
      'accessDenied.forbidden'
    );
  });

  it('asks a signed-out visitor to sign in before Owner pages', () => {
    renderWith(signedOut, ownerGuarded);

    expect(screen.queryByText('owner content')).not.toBeInTheDocument();
    expect(screen.getByRole('alert')).toHaveTextContent(
      'accessDenied.notSignedIn'
    );
  });

  it('links back to the home page when access is denied', () => {
    renderWith(signedInAs(ROLES.Owner), guarded);

    expect(
      screen.getByRole('link', { name: 'accessDenied.backHome' })
    ).toHaveAttribute('href', '/');
  });
});
