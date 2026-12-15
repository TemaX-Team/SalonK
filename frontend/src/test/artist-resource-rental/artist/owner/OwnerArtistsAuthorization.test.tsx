import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { I18nextProvider } from 'react-i18next';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import OwnerArtists from '@/pages/artist-resource-rental/artist/owner/OwnerArtists';
import { ownerArtistApi } from '@/pages/artist-resource-rental/artist/owner/ownerArtistApi';
import type { OwnerArtistProfile } from '@/pages/artist-resource-rental/artist/owner/ownerArtistTypes';
import { createTestI18n } from '@/test/i18nTestInstance';

// SLK-64 Authorize artist on the owner's Artist management page: pending artists are
// marked in the list, and approving one updates the list (AC3).

vi.mock('@/pages/artist-resource-rental/artist/owner/ownerArtistApi', () => ({
  ownerArtistApi: {
    searchArtists: vi.fn(),
    getArtistProfile: vi.fn(),
    updateArtistProfile: vi.fn(),
    setArtistAuthorization: vi.fn(),
  },
}));

const nina: OwnerArtistProfile = {
  artistId: '7',
  name: 'Nina Roy',
  email: 'nina@example.com',
  phoneNumber: '5145550111',
  notes: null,
  isAuthorized: false,
};

const sam: OwnerArtistProfile = {
  artistId: '8',
  name: 'Sam Tremblay',
  email: 'sam@example.com',
  phoneNumber: '5145550112',
  notes: null,
  isAuthorized: true,
};

async function renderPage() {
  const i18n = await createTestI18n('fr');
  render(
    <I18nextProvider i18n={i18n}>
      <OwnerArtists />
    </I18nextProvider>
  );
}

describe('OwnerArtists — authorization', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.stubGlobal(
      'matchMedia',
      vi.fn().mockImplementation(query => ({
        matches: false,
        media: query,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      }))
    );
  });

  it('marks only the artists waiting for approval in the list', async () => {
    vi.mocked(ownerArtistApi.searchArtists).mockResolvedValue([nina, sam]);

    await renderPage();

    const ninaButton = await screen.findByRole('button', { name: /Nina Roy/ });
    const samButton = screen.getByRole('button', { name: /Sam Tremblay/ });
    expect(within(ninaButton).getByText('En attente')).toBeInTheDocument();
    expect(within(samButton).queryByText('En attente')).not.toBeInTheDocument();
  });

  it('approving an artist from their profile refreshes the list', async () => {
    const user = userEvent.setup();
    vi.mocked(ownerArtistApi.searchArtists)
      .mockResolvedValueOnce([nina, sam])
      .mockResolvedValue([{ ...nina, isAuthorized: true }, sam]);
    vi.mocked(ownerArtistApi.getArtistProfile).mockResolvedValue(nina);
    vi.mocked(ownerArtistApi.setArtistAuthorization).mockResolvedValue({ ...nina, isAuthorized: true });
    await renderPage();

    await user.click(await screen.findByRole('button', { name: /Nina Roy/ }));
    await user.click(await screen.findByRole('button', { name: "Autoriser l'artiste" }));

    expect(ownerArtistApi.setArtistAuthorization).toHaveBeenCalledWith('7', true);
    expect(await screen.findByText('Nina Roy est maintenant autorisé.')).toBeInTheDocument();
    await vi.waitFor(() => {
      expect(within(screen.getByRole('button', { name: /Nina Roy/ })).queryByText('En attente')).not.toBeInTheDocument();
    });
    expect(ownerArtistApi.searchArtists).toHaveBeenCalledTimes(2);
  });
});
