import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { I18nextProvider } from 'react-i18next';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import ArtistAuthorizationPanel from '@/pages/artist-resource-rental/artist/owner/ArtistAuthorizationPanel';
import { ownerArtistApi } from '@/pages/artist-resource-rental/artist/owner/ownerArtistApi';
import { expectNoAxeViolations } from '@/test/axe';
import { createTestI18n } from '@/test/i18nTestInstance';

// SLK-64 Authorize artist: the Authorization section of an artist's profile (owner).

vi.mock('@/pages/artist-resource-rental/artist/owner/ownerArtistApi', () => ({
  ownerArtistApi: { setArtistAuthorization: vi.fn() },
}));

function profile(isAuthorized: boolean) {
  return {
    artistId: '7',
    name: 'Nina Roy',
    email: 'nina@example.com',
    phoneNumber: '5145550111',
    notes: null,
    isAuthorized,
  };
}

async function renderPanel(isAuthorized: boolean, language = 'fr') {
  const onChanged = vi.fn();
  const i18n = await createTestI18n(language);
  const view = render(
    <I18nextProvider i18n={i18n}>
      <ArtistAuthorizationPanel artistId="7" name="Nina Roy" isAuthorized={isAuthorized} onChanged={onChanged} />
    </I18nextProvider>
  );
  return { onChanged, ...view };
}

describe('ArtistAuthorizationPanel', () => {
  beforeEach(() => {
    vi.mocked(ownerArtistApi.setArtistAuthorization).mockReset();
  });

  // AC3: the owner can authorize an artist that registered.
  it('authorizes a pending artist', async () => {
    const user = userEvent.setup();
    vi.mocked(ownerArtistApi.setArtistAuthorization).mockResolvedValue(profile(true));
    const { onChanged } = await renderPanel(false);

    expect(screen.getByText("En attente d'approbation")).toBeInTheDocument();
    expect(screen.getByText(/ne peut rien voir dans l'application/)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: "Autoriser l'artiste" }));

    expect(ownerArtistApi.setArtistAuthorization).toHaveBeenCalledWith('7', true);
    expect(await screen.findByRole('status')).toHaveTextContent('Nina Roy est maintenant autorisé.');
    expect(screen.getByText('Autorisé')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: "Retirer l'autorisation" })).toBeInTheDocument();
    expect(onChanged).toHaveBeenCalledTimes(1);
  });

  // AC3: the owner can deauthorize an artist, after confirming.
  it('removes the authorization only after confirming', async () => {
    const user = userEvent.setup();
    vi.mocked(ownerArtistApi.setArtistAuthorization).mockResolvedValue(profile(false));
    const { onChanged } = await renderPanel(true);

    await user.click(screen.getByRole('button', { name: "Retirer l'autorisation" }));

    expect(ownerArtistApi.setArtistAuthorization).not.toHaveBeenCalled();
    expect(screen.getByText(/Ses réservations existantes ne sont pas annulées/)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: "Oui, retirer l'autorisation" }));

    expect(ownerArtistApi.setArtistAuthorization).toHaveBeenCalledWith('7', false);
    expect(await screen.findByRole('status')).toHaveTextContent("L'autorisation de Nina Roy a été retirée.");
    expect(screen.getByRole('button', { name: "Autoriser l'artiste" })).toBeInTheDocument();
    expect(onChanged).toHaveBeenCalledTimes(1);
  });

  it('can back out of removing the authorization', async () => {
    const user = userEvent.setup();
    await renderPanel(true);

    await user.click(screen.getByRole('button', { name: "Retirer l'autorisation" }));
    await user.click(screen.getByRole('button', { name: 'Annuler' }));

    expect(ownerArtistApi.setArtistAuthorization).not.toHaveBeenCalled();
    expect(screen.getByText('Autorisé')).toBeInTheDocument();
  });

  it('says nothing changed when saving fails', async () => {
    const user = userEvent.setup();
    vi.mocked(ownerArtistApi.setArtistAuthorization).mockRejectedValue(new Error('HTTP 500'));
    const { onChanged } = await renderPanel(false);

    await user.click(screen.getByRole('button', { name: "Autoriser l'artiste" }));

    expect(await screen.findByRole('alert')).toHaveTextContent("Rien n'a été modifié.");
    expect(screen.getByText("En attente d'approbation")).toBeInTheDocument();
    expect(onChanged).not.toHaveBeenCalled();
  });

  // AC5: the approval process is localized.
  it('is shown in English', async () => {
    await renderPanel(false, 'en');

    expect(screen.getByRole('heading', { name: 'Authorization' })).toBeInTheDocument();
    expect(screen.getByText('Awaiting approval')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Authorize artist' })).toBeInTheDocument();
  });

  it('has no accessibility violations while confirming', async () => {
    const user = userEvent.setup();
    const { container } = await renderPanel(true);

    await user.click(screen.getByRole('button', { name: "Retirer l'autorisation" }));

    await expectNoAxeViolations(container);
  });
});
