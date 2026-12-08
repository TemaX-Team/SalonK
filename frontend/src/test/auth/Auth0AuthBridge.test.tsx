import type { ReactNode } from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Auth0AuthBridge, ACCOUNT_TYPE_CLAIM } from '@/auth/Auth0AuthBridge';
import { useAuth } from '@/auth/AuthContext';
import { NavBar } from '@/shared/components/top&bottom/Navbar';

vi.mock('react-i18next', () => ({
  useTranslation: vi.fn(),
}));

const getAccessTokenSilently = vi.fn();

let auth0State: {
  isLoading: boolean;
  isAuthenticated: boolean;
  user?: Record<string, unknown>;
} = { isLoading: false, isAuthenticated: false };

vi.mock('@auth0/auth0-react', () => ({
  useAuth0: () => ({
    ...auth0State,
    getAccessTokenSilently,
    loginWithRedirect: vi.fn(),
    logout: vi.fn(),
  }),
}));

function ShowAuth() {
  const { isAuthenticated, role, getAccessToken } = useAuth();
  return (
    <>
      <p>authenticated: {String(isAuthenticated)}</p>
      <p>role: {role ?? 'none'}</p>
      <button type="button" onClick={() => void getAccessToken().then(t => (document.title = String(t)))}>
        token
      </button>
    </>
  );
}

function renderWithBridge(ui: ReactNode) {
  return render(
    <MemoryRouter>
      <Auth0AuthBridge>{ui}</Auth0AuthBridge>
    </MemoryRouter>
  );
}

describe('Auth0AuthBridge', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    document.title = '';
    vi.mocked(useTranslation).mockReturnValue({
      t: (key: string) => key,
      i18n: { language: 'fr', resolvedLanguage: 'fr', changeLanguage: vi.fn() },
    } as unknown as ReturnType<typeof useTranslation>);
  });

  it('treats a signed-out visitor as having no role', () => {
    auth0State = { isLoading: false, isAuthenticated: false };

    renderWithBridge(<ShowAuth />);

    expect(screen.getByText('role: none')).toBeInTheDocument();
  });

  it('makes a signed-in user without a role a Client', () => {
    auth0State = { isLoading: false, isAuthenticated: true, user: { sub: 'auth0|maria' } };

    renderWithBridge(<ShowAuth />);

    expect(screen.getByText('role: Client')).toBeInTheDocument();
  });

  it('makes a user registered as an artist an Artist', () => {
    auth0State = { isLoading: false, isAuthenticated: true, user: { [ACCOUNT_TYPE_CLAIM]: 'artist' } };

    renderWithBridge(<ShowAuth />);

    expect(screen.getByText('role: Artist')).toBeInTheDocument();
  });

  it('makes a user registered as a client a Client', () => {
    auth0State = { isLoading: false, isAuthenticated: true, user: { [ACCOUNT_TYPE_CLAIM]: 'client' } };

    renderWithBridge(<ShowAuth />);

    expect(screen.getByText('role: Client')).toBeInTheDocument();
  });

  it('gets the access token from Auth0 when signed in', async () => {
    auth0State = { isLoading: false, isAuthenticated: true, user: {} };
    getAccessTokenSilently.mockResolvedValue('auth0-token');

    renderWithBridge(<ShowAuth />);
    await userEvent.setup().click(screen.getByRole('button', { name: 'token' }));

    await vi.waitFor(() => expect(document.title).toBe('auth0-token'));
  });

  it('returns no token when Auth0 cannot provide one', async () => {
    auth0State = { isLoading: false, isAuthenticated: true, user: {} };
    getAccessTokenSilently.mockRejectedValue(new Error('login_required'));

    renderWithBridge(<ShowAuth />);
    await userEvent.setup().click(screen.getByRole('button', { name: 'token' }));

    await vi.waitFor(() => expect(document.title).toBe('null'));
  });

  it('shows "My appointments" in the profile menu for a signed-in client', async () => {
    auth0State = { isLoading: false, isAuthenticated: true, user: {} };
    const user = userEvent.setup();

    renderWithBridge(<NavBar />);
    await user.click(screen.getByRole('button', { name: 'Profile menu' }));

    expect(screen.getByRole('link', { name: 'MyAppointments' })).toHaveAttribute('href', '/client/schedule');
    expect(screen.getByRole('link', { name: 'SalonSchedule' })).toHaveAttribute('href', '/client/available-schedule');
  });

  it('hides "My appointments" for an artist', async () => {
    auth0State = { isLoading: false, isAuthenticated: true, user: { [ACCOUNT_TYPE_CLAIM]: 'artist' } };
    const user = userEvent.setup();

    renderWithBridge(<NavBar />);
    await user.click(screen.getByRole('button', { name: 'Profile menu' }));

    expect(screen.queryByRole('link', { name: 'MyAppointments' })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'SalonSchedule' })).not.toBeInTheDocument();
  });
});
