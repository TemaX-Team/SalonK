import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { I18nextProvider } from 'react-i18next';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthContext, type AuthState } from '@/auth/AuthContext';
import { ROLES, type Role } from '@/auth/roles';
import ArtistApprovalGate from '@/pages/artist-resource-rental/artist/approval/ArtistApprovalGate';
import { getCurrentArtist } from '@/pages/artist-resource-rental/reservation/helpers/resourceScheduleApi';
import { ApiError } from '@/shared/api/apiClient';
import { expectNoAxeViolations } from '@/test/axe';
import { createTestI18n } from '@/test/i18nTestInstance';

// SLK-64 Authorize artist: an artist sees their pages only once approved (AC1, AC4).

vi.mock('@/pages/artist-resource-rental/reservation/helpers/resourceScheduleApi', () => ({
  getCurrentArtist: vi.fn(),
}));

function signedInAs(role: Role): AuthState {
  return {
    isLoading: false,
    isAuthenticated: true,
    role,
    getAccessToken: () => Promise.resolve('token'),
  };
}

async function renderGate(role: Role = ROLES.Artist, language = 'fr') {
  const i18n = await createTestI18n(language);
  return render(
    <I18nextProvider i18n={i18n}>
      <AuthContext.Provider value={signedInAs(role)}>
        <MemoryRouter>
          <ArtistApprovalGate>
            <p>Horaire des ressources</p>
          </ArtistApprovalGate>
        </MemoryRouter>
      </AuthContext.Provider>
    </I18nextProvider>
  );
}

describe('ArtistApprovalGate', () => {
  beforeEach(() => {
    vi.mocked(getCurrentArtist).mockReset();
  });

  // AC1: until approved, the artist sees a waiting page instead of the app.
  it('shows the waiting page to an artist who is not approved', async () => {
    vi.mocked(getCurrentArtist).mockRejectedValue(new ApiError(403, '{"code":"ARTIST_NOT_AUTHORIZED"}'));

    await renderGate();

    expect(await screen.findByRole('heading', { name: "Compte en attente d'approbation" })).toBeInTheDocument();
    expect(screen.queryByText('Horaire des ressources')).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: "Retour à l'accueil" })).toHaveAttribute('href', '/');
  });

  it('also shows the waiting page when the artist account is not set up yet', async () => {
    vi.mocked(getCurrentArtist).mockRejectedValue(new ApiError(404, '{"code":"ARTIST_NOT_FOUND"}'));

    await renderGate();

    expect(await screen.findByRole('heading', { name: "Compte en attente d'approbation" })).toBeInTheDocument();
  });

  // AC4: after approval, the artist sees their pages.
  it('shows the page to an approved artist', async () => {
    vi.mocked(getCurrentArtist).mockResolvedValue({ artistId: 3 });

    await renderGate();

    expect(await screen.findByText('Horaire des ressources')).toBeInTheDocument();
  });

  it('does not check anything for the owner', async () => {
    await renderGate(ROLES.Owner);

    expect(screen.getByText('Horaire des ressources')).toBeInTheDocument();
    expect(getCurrentArtist).not.toHaveBeenCalled();
  });

  it('offers to try again when the check fails', async () => {
    const user = userEvent.setup();
    vi.mocked(getCurrentArtist)
      .mockRejectedValueOnce(new ApiError(500, ''))
      .mockResolvedValue({ artistId: 3 });

    await renderGate();

    expect(await screen.findByRole('alert')).toHaveTextContent('Impossible de vérifier votre compte.');
    await user.click(screen.getByRole('button', { name: 'Réessayer' }));

    expect(await screen.findByText('Horaire des ressources')).toBeInTheDocument();
  });

  // AC5: localized.
  it('shows the waiting page in English', async () => {
    vi.mocked(getCurrentArtist).mockRejectedValue(new ApiError(403, ''));

    await renderGate(ROLES.Artist, 'en');

    expect(await screen.findByRole('heading', { name: 'Account awaiting approval' })).toBeInTheDocument();
  });

  it('has no accessibility violations on the waiting page', async () => {
    vi.mocked(getCurrentArtist).mockRejectedValue(new ApiError(403, ''));
    const { container } = await renderGate();

    await screen.findByRole('heading', { name: "Compte en attente d'approbation" });

    await expectNoAxeViolations(container);
  });
});
