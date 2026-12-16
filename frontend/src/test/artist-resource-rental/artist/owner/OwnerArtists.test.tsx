import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

import {
  render,
  screen,
  waitFor,
  cleanup,
  within,
  fireEvent,
} from '@testing-library/react';

import userEvent from '@testing-library/user-event';
import { useTranslation } from 'react-i18next';

import OwnerArtists from '@/pages/artist-resource-rental/artist/owner/OwnerArtists';

import { ownerArtistApi } from '@/pages/artist-resource-rental/artist/owner/ownerArtistApi';

import type {
  OwnerArtistSummary,
  OwnerArtistProfile,
} from '@/pages/artist-resource-rental/artist/owner/ownerArtistTypes';

import { expectNoAxeViolations } from '@/test/axe';

vi.mock('react-i18next', () => ({
  useTranslation: vi.fn(),
}));

vi.mock('@/pages/artist-resource-rental/artist/owner/ownerArtistApi', () => ({
  ownerArtistApi: {
    searchArtists: vi.fn(),
    getArtistProfile: vi.fn(),
    updateArtistProfile: vi.fn(),
  },
}));

const charlotte: OwnerArtistSummary = {
  artistId: '1',
  name: 'Charlotte Bouchard',
  email: 'charlotte@example.com',
  phoneNumber: '514-555-0104',

  isAuthorized: true,
};

const emma: OwnerArtistSummary = {
  artistId: '2',
  name: 'Emma Gagnon',
  email: 'emma@example.com',
  phoneNumber: '514-555-0102',

  isAuthorized: true,
};

const charlotteProfile: OwnerArtistProfile = {
  ...charlotte,
  notes: 'Prefers morning appointments.',
};

const emmaProfile: OwnerArtistProfile = {
  ...emma,
  notes: null,
};

function mockLanguage(language = 'en', ready = true) {
  vi.mocked(useTranslation).mockReturnValue({
    t: (key: string) => key,
    i18n: { language },
    ready,
  } as unknown as ReturnType<typeof useTranslation>);
}

function mockMobile(mobile = false) {
  vi.stubGlobal(
    'matchMedia',
    vi.fn().mockImplementation(query => ({
      matches: mobile,
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    }))
  );
}

async function selectCharlotte() {
  const user = userEvent.setup();

  await user.click(
    await screen.findByRole('button', {
      name: /Charlotte Bouchard/,
    })
  );

  await screen.findByLabelText('ownerArtists.name');

  return user;
}

async function editCharlotte() {
  const user = await selectCharlotte();

  await user.click(
    screen.getByRole('button', {
      name: 'ownerArtists.edit',
    })
  );

  return user;
}

describe('OwnerArtists', () => {
  beforeEach(() => {
    vi.resetAllMocks();

    mockLanguage();
    mockMobile();

    vi.mocked(ownerArtistApi.searchArtists).mockResolvedValue([
      charlotte,
      emma,
    ]);

    vi.mocked(ownerArtistApi.getArtistProfile).mockResolvedValue(
      charlotteProfile
    );

    vi.mocked(ownerArtistApi.updateArtistProfile).mockResolvedValue(
      charlotteProfile
    );
  });

  it.each([
    ['name', '12345'],
    ['name', 'Emma@Laurent'],
    ['email', 'invalid-email'],
    ['email', 'emma@example'],
    ['phone', '12345'],
    ['privateNotes', 'a'.repeat(2001)],
  ])('rejects invalid %s values', async (field, value) => {
    render(<OwnerArtists />);

    await editCharlotte();

    const input = screen.getByLabelText(`ownerArtists.${field}`);

    fireEvent.change(input, {
      target: { value },
    });

    const form = input.closest('form')!;

    fireEvent.submit(form);

    expect(input).toHaveAttribute('aria-invalid', 'true');

    expect(ownerArtistApi.updateArtistProfile).not.toHaveBeenCalled();
  });

  it.each([
    ['+1 (514) 555-1234', '5145551234'],
    ['514-555-1234', '5145551234'],
    ['abcdefgh', ''],
  ])('handles pasted phone number "%s"', async (text, expected) => {
    render(<OwnerArtists />);

    await editCharlotte();

    const phone = screen.getByLabelText(
      'ownerArtists.phone'
    ) as HTMLInputElement;

    fireEvent.change(phone, {
      target: { value: '' },
    });

    phone.setSelectionRange(0, 0);

    fireEvent.paste(phone, {
      clipboardData: {
        getData: () => text,
      },
    });

    expect(phone).toHaveValue(expected);
  });

  it('ignores phone paste while the profile is read-only', async () => {
    render(<OwnerArtists />);

    await selectCharlotte();

    const phone = screen.getByLabelText('ownerArtists.phone');

    fireEvent.paste(phone, {
      clipboardData: {
        getData: () => '5145559999',
      },
    });

    expect(phone).toHaveValue('5145550104');
  });

  it('displays missing optional profile information', async () => {
    vi.mocked(ownerArtistApi.getArtistProfile).mockResolvedValue({
      ...charlotteProfile,
      email: null,
      phoneNumber: '',
      notes: null,
    });

    render(<OwnerArtists />);

    await selectCharlotte();

    expect(screen.getByLabelText('ownerArtists.email')).toHaveValue('');

    expect(screen.getByLabelText('ownerArtists.phone')).toHaveValue('');

    expect(screen.getByLabelText('ownerArtists.privateNotes')).toHaveValue('');
  });

  it('displays an artist profile in French', async () => {
    mockLanguage('fr', true);

    render(<OwnerArtists />);

    await selectCharlotte();

    expect(screen.getByLabelText('ownerArtists.name')).toHaveValue(
      'Charlotte Bouchard'
    );
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('displays the artist management heading', () => {
    render(<OwnerArtists />);

    expect(
      screen.getByRole('heading', {
        name: 'ownerArtists.title',
      })
    ).toBeInTheDocument();
  });

  it('loads the artist list', async () => {
    render(<OwnerArtists />);

    expect(await screen.findByText('Charlotte Bouchard')).toBeInTheDocument();

    expect(screen.getByText('Emma Gagnon')).toBeInTheDocument();

    expect(ownerArtistApi.searchArtists).toHaveBeenCalledWith(
      '',
      expect.any(AbortSignal)
    );
  });

  it('asks the owner to select a artist', () => {
    render(<OwnerArtists />);

    expect(screen.getByText('ownerArtists.selectArtist')).toBeInTheDocument();
  });

  it('displays the loading state', () => {
    render(<OwnerArtists />);

    expect(screen.getByText('ownerArtists.loadingArtists')).toBeInTheDocument();
  });

  it.each(['Charlotte', 'charlotte@example.com', '514-555-0104'])(
    'searches using %s',
    async searchTerm => {
      const user = userEvent.setup();

      render(<OwnerArtists />);

      await screen.findByText('Charlotte Bouchard');

      vi.mocked(ownerArtistApi.searchArtists).mockResolvedValue([charlotte]);

      await user.type(screen.getByRole('searchbox'), searchTerm);

      await waitFor(() => {
        expect(ownerArtistApi.searchArtists).toHaveBeenLastCalledWith(
          searchTerm,
          expect.any(AbortSignal)
        );
      });

      await screen.findByText('Charlotte Bouchard');

      expect(screen.queryByText('Emma Gagnon')).not.toBeInTheDocument();
    }
  );

  it('displays an empty artist list', async () => {
    vi.mocked(ownerArtistApi.searchArtists).mockResolvedValue([]);

    render(<OwnerArtists />);

    expect(
      await screen.findByText('ownerArtists.noArtists')
    ).toBeInTheDocument();
  });

  it('displays a artist list error', async () => {
    vi.mocked(ownerArtistApi.searchArtists).mockRejectedValue(
      new Error('HTTP_500')
    );

    render(<OwnerArtists />);

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'ownerArtists.listError'
    );
  });

  it('retries a failed artist list request', async () => {
    const user = userEvent.setup();

    vi.mocked(ownerArtistApi.searchArtists).mockRejectedValueOnce(
      new Error('HTTP_500')
    );

    render(<OwnerArtists />);

    await screen.findByRole('alert');

    await user.click(
      screen.getByRole('button', {
        name: 'ownerArtists.retry',
      })
    );

    expect(await screen.findByText('Charlotte Bouchard')).toBeInTheDocument();
  });

  it('loads the selected artist profile', async () => {
    render(<OwnerArtists />);

    await selectCharlotte();

    expect(ownerArtistApi.getArtistProfile).toHaveBeenCalledWith(
      '1',
      expect.any(AbortSignal)
    );

    expect(screen.getByLabelText('ownerArtists.name')).toHaveValue(
      'Charlotte Bouchard'
    );

    expect(screen.getByLabelText('ownerArtists.email')).toHaveValue(
      'charlotte@example.com'
    );
  });

  it('normalizes existing phone numbers', async () => {
    render(<OwnerArtists />);

    await selectCharlotte();

    expect(screen.getByLabelText('ownerArtists.phone')).toHaveValue(
      '5145550104'
    );
  });

  it('displays private owner notes', async () => {
    render(<OwnerArtists />);

    await selectCharlotte();

    expect(screen.getByLabelText('ownerArtists.privateNotes')).toHaveValue(
      'Prefers morning appointments.'
    );
  });

  it('keeps profile fields read-only initially', async () => {
    render(<OwnerArtists />);

    await selectCharlotte();

    expect(screen.getByLabelText('ownerArtists.name')).toHaveAttribute(
      'readonly'
    );

    expect(screen.getByLabelText('ownerArtists.privateNotes')).toHaveAttribute(
      'readonly'
    );
  });

  it('enables editing when requested', async () => {
    render(<OwnerArtists />);

    await editCharlotte();

    expect(screen.getByLabelText('ownerArtists.name')).not.toHaveAttribute(
      'readonly'
    );

    expect(
      screen.getByRole('button', {
        name: 'ownerArtists.save',
      })
    ).toBeInTheDocument();
  });

  it('saves updated contact information and notes', async () => {
    render(<OwnerArtists />);

    const user = await editCharlotte();

    const name = screen.getByLabelText('ownerArtists.name');

    const notes = screen.getByLabelText('ownerArtists.privateNotes');

    await user.clear(name);
    await user.type(name, 'Charlotte Updated');

    await user.clear(notes);
    await user.type(notes, 'New private notes');

    vi.mocked(ownerArtistApi.updateArtistProfile).mockResolvedValue({
      ...charlotteProfile,
      name: 'Charlotte Updated',
      notes: 'New private notes',
    });

    await user.click(
      screen.getByRole('button', {
        name: 'ownerArtists.save',
      })
    );

    await waitFor(() => {
      expect(ownerArtistApi.updateArtistProfile).toHaveBeenCalledWith('1', {
        name: 'Charlotte Updated',
        email: 'charlotte@example.com',
        phoneNumber: '5145550104',
        notes: 'New private notes',
      });
    });

    expect(
      await screen.findByText('ownerArtists.saveSuccess')
    ).toBeInTheDocument();
  });

  it('allows updating email and phone number', async () => {
    render(<OwnerArtists />);

    const user = await editCharlotte();

    const email = screen.getByLabelText('ownerArtists.email');

    const phone = screen.getByLabelText('ownerArtists.phone');

    await user.clear(email);
    await user.type(email, 'updated@example.com');

    await user.clear(phone);
    await user.type(phone, '5145559999');

    await user.click(
      screen.getByRole('button', {
        name: 'ownerArtists.save',
      })
    );

    await waitFor(() => {
      expect(ownerArtistApi.updateArtistProfile).toHaveBeenCalledWith(
        '1',
        expect.objectContaining({
          email: 'updated@example.com',
          phoneNumber: '5145559999',
        })
      );
    });
  });

  it('allows clearing optional fields', async () => {
    render(<OwnerArtists />);

    const user = await editCharlotte();

    await user.clear(screen.getByLabelText('ownerArtists.phone'));

    await user.clear(screen.getByLabelText('ownerArtists.privateNotes'));

    await user.click(
      screen.getByRole('button', {
        name: 'ownerArtists.save',
      })
    );

    await waitFor(() => {
      expect(ownerArtistApi.updateArtistProfile).toHaveBeenCalledWith(
        '1',
        expect.objectContaining({
          phoneNumber: null,
          notes: null,
        })
      );
    });
  });

  it('cancels editing without saving', async () => {
    render(<OwnerArtists />);

    const user = await editCharlotte();

    const name = screen.getByLabelText('ownerArtists.name');

    await user.clear(name);
    await user.type(name, 'Unsaved name');

    await user.click(
      screen.getByRole('button', {
        name: 'ownerArtists.cancel',
      })
    );

    expect(name).toHaveValue('Charlotte Bouchard');
    expect(name).toHaveAttribute('readonly');

    expect(ownerArtistApi.updateArtistProfile).not.toHaveBeenCalled();
  });

  it('displays an error when saving fails', async () => {
    vi.mocked(ownerArtistApi.updateArtistProfile).mockRejectedValue(
      new Error('HTTP_500')
    );

    render(<OwnerArtists />);

    const user = await editCharlotte();

    await user.click(
      screen.getByRole('button', {
        name: 'ownerArtists.save',
      })
    );

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'ownerArtists.saveError'
    );

    expect(screen.getByLabelText('ownerArtists.name')).not.toHaveAttribute(
      'readonly'
    );
  });

  it('displays a profile loading error', async () => {
    vi.mocked(ownerArtistApi.getArtistProfile).mockRejectedValue(
      new Error('HTTP_404')
    );

    const user = userEvent.setup();

    render(<OwnerArtists />);

    await user.click(
      await screen.findByRole('button', {
        name: /Charlotte Bouchard/,
      })
    );

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'ownerArtists.profileError'
    );
  });

  it('retries a failed profile request', async () => {
    vi.mocked(ownerArtistApi.getArtistProfile).mockRejectedValueOnce(
      new Error('HTTP_500')
    );

    const user = userEvent.setup();

    render(<OwnerArtists />);

    await user.click(
      await screen.findByRole('button', {
        name: /Charlotte Bouchard/,
      })
    );

    await screen.findByRole('alert');

    await user.click(
      screen.getByRole('button', {
        name: 'ownerArtists.retry',
      })
    );

    expect(await screen.findByLabelText('ownerArtists.name')).toHaveValue(
      'Charlotte Bouchard'
    );
  });

  it('preserves edits when switching artists is declined', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(false);

    render(<OwnerArtists />);

    const user = await editCharlotte();

    await user.click(
      screen.getByRole('button', {
        name: /Emma Gagnon/,
      })
    );

    expect(window.confirm).toHaveBeenCalled();

    expect(screen.getByLabelText('ownerArtists.name')).toHaveValue(
      'Charlotte Bouchard'
    );

    expect(
      screen.getByRole('button', {
        name: 'ownerArtists.save',
      })
    ).toBeInTheDocument();
  });

  it('allows switching artists after confirmation', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true);

    render(<OwnerArtists />);

    const user = await editCharlotte();

    vi.mocked(ownerArtistApi.getArtistProfile).mockResolvedValue(emmaProfile);

    await user.click(
      screen.getByRole('button', {
        name: /Emma Gagnon/,
      })
    );

    await waitFor(() => {
      expect(screen.getByLabelText('ownerArtists.name')).toHaveValue(
        'Emma Gagnon'
      );
    });
  });

  it('waits for translations to become ready', () => {
    mockLanguage('en', false);

    const { container } = render(<OwnerArtists />);

    expect(container.querySelector('main')).toHaveAttribute(
      'aria-busy',
      'true'
    );
  });

  it('passes accessibility checks on desktop', async () => {
    const { container } = render(<OwnerArtists />);

    await selectCharlotte();

    await expectNoAxeViolations(container);
  });

  it('opens a artist profile in a mobile dialog', async () => {
    mockMobile(true);

    render(<OwnerArtists />);

    await selectCharlotte();

    const dialog = await screen.findByRole('dialog');

    expect(dialog).toBeInTheDocument();

    expect(within(dialog).getByLabelText('ownerArtists.name')).toHaveValue(
      'Charlotte Bouchard'
    );
  });

  it('closes the mobile profile and returns to artists', async () => {
    mockMobile(true);

    render(<OwnerArtists />);

    const user = await selectCharlotte();

    await user.click(
      screen.getByRole('button', {
        name: 'ownerArtists.backToArtists',
      })
    );

    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });

    expect(screen.getByRole('searchbox')).toBeInTheDocument();
  });

  it('preserves search results after closing the mobile profile', async () => {
    mockMobile(true);

    const user = userEvent.setup();

    render(<OwnerArtists />);

    await screen.findByText('Charlotte Bouchard');

    vi.mocked(ownerArtistApi.searchArtists).mockResolvedValue([charlotte]);

    await user.type(screen.getByRole('searchbox'), 'Charlotte');

    await waitFor(() => {
      expect(ownerArtistApi.searchArtists).toHaveBeenLastCalledWith(
        'Charlotte',
        expect.any(AbortSignal)
      );
    });

    await selectCharlotte();

    await user.click(
      screen.getByRole('button', {
        name: 'ownerArtists.backToArtists',
      })
    );

    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });

    expect(screen.getByRole('searchbox')).toHaveValue('Charlotte');
  });

  it('protects unsaved changes when closing the mobile dialog', async () => {
    mockMobile(true);

    vi.spyOn(window, 'confirm').mockReturnValue(false);

    render(<OwnerArtists />);

    const user = await editCharlotte();

    await user.click(
      screen.getByRole('button', {
        name: 'ownerArtists.backToArtists',
      })
    );

    expect(window.confirm).toHaveBeenCalled();

    expect(screen.getByRole('dialog')).toBeInTheDocument();
  });

  it('closes the mobile dialog after discarding edits', async () => {
    mockMobile(true);

    vi.spyOn(window, 'confirm').mockReturnValue(true);

    render(<OwnerArtists />);

    const user = await editCharlotte();

    await user.click(
      screen.getByRole('button', {
        name: 'ownerArtists.backToArtists',
      })
    );

    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });

    expect(ownerArtistApi.updateArtistProfile).not.toHaveBeenCalled();
  });

  it('passes accessibility checks in the mobile dialog', async () => {
    mockMobile(true);

    render(<OwnerArtists />);

    await selectCharlotte();

    const dialog = await screen.findByRole('dialog');

    await expectNoAxeViolations(dialog);
  });
});
