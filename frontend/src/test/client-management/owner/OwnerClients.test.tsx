import {
  describe,
  it,
  expect,
  vi,
  beforeEach,
  afterEach,
} from 'vitest';

import {
  render,
  screen,
  waitFor,
  cleanup,
  within,
} from '@testing-library/react';

import userEvent from '@testing-library/user-event';
import { useTranslation } from 'react-i18next';

import OwnerClients from '@/pages/client-management/owner/OwnerClients';

import { ownerClientApi } from '@/pages/client-management/owner/ownerClientApi';

import type {
  OwnerClientSummary,
  OwnerClientProfile,
} from '@/pages/client-management/owner/ownerClientTypes';

import { expectNoAxeViolations } from '@/test/axe';

vi.mock('react-i18next', () => ({
  useTranslation: vi.fn(),
}));

vi.mock(
  '@/pages/client-management/owner/ownerClientApi',
  () => ({
    ownerClientApi: {
      searchClients: vi.fn(),
      getClientProfile: vi.fn(),
      updateClientProfile: vi.fn(),
    },
  }),
);

const charlotte: OwnerClientSummary = {
  clientId: '1',
  fullName: 'Charlotte Bouchard',
  email: 'charlotte@example.com',
  phoneNumber: '514-555-0104',
};

const emma: OwnerClientSummary = {
  clientId: '2',
  fullName: 'Emma Gagnon',
  email: 'emma@example.com',
  phoneNumber: '514-555-0102',
};

const charlotteProfile: OwnerClientProfile = {
  ...charlotte,
  notes: 'Prefers morning appointments.',
  appointmentHistory: [
    {
      appointmentId: '1',
      serviceNamesFr: ['Manucure'],
      serviceNamesEn: ['Manicure'],
      startTime: '2026-12-01T09:00:00-05:00',
      endTime: '2026-12-01T09:45:00-05:00',
      status: 'Paid',
    },
  ],
};

const emmaProfile: OwnerClientProfile = {
  ...emma,
  notes: null,
  appointmentHistory: [],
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
    })),
  );
}

async function selectCharlotte() {
  const user = userEvent.setup();

  await user.click(
    await screen.findByRole('button', {
      name: /Charlotte Bouchard/,
    }),
  );

  await screen.findByLabelText('ownerClients.fullName');

  return user;
}

async function editCharlotte() {
  const user = await selectCharlotte();

  await user.click(
    screen.getByRole('button', {
      name: 'ownerClients.edit',
    }),
  );

  return user;
}

describe('OwnerClients', () => {
  beforeEach(() => {
    vi.resetAllMocks();

    mockLanguage();
    mockMobile();

    vi.mocked(ownerClientApi.searchClients)
      .mockResolvedValue([charlotte, emma]);

    vi.mocked(ownerClientApi.getClientProfile)
      .mockResolvedValue(charlotteProfile);

    vi.mocked(ownerClientApi.updateClientProfile)
      .mockResolvedValue(charlotteProfile);
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('displays the client management heading', () => {
    render(<OwnerClients />);

    expect(
      screen.getByRole('heading', {
        name: 'ownerClients.title',
      }),
    ).toBeInTheDocument();
  });

  it('loads the client list', async () => {
    render(<OwnerClients />);

    expect(
      await screen.findByText('Charlotte Bouchard'),
    ).toBeInTheDocument();

    expect(
      screen.getByText('Emma Gagnon'),
    ).toBeInTheDocument();

    expect(
      ownerClientApi.searchClients,
    ).toHaveBeenCalledWith(
      '',
      expect.any(AbortSignal),
    );
  });

  it('asks the owner to select a client', () => {
    render(<OwnerClients />);

    expect(
      screen.getByText('ownerClients.selectClient'),
    ).toBeInTheDocument();
  });

  it('displays the loading state', () => {
    render(<OwnerClients />);

    expect(
      screen.getByText('ownerClients.loadingClients'),
    ).toBeInTheDocument();
  });

  it.each([
    'Charlotte',
    'charlotte@example.com',
    '514-555-0104',
  ])('searches using %s', async searchTerm => {
    const user = userEvent.setup();

    render(<OwnerClients />);

    await screen.findByText('Charlotte Bouchard');

    vi.mocked(ownerClientApi.searchClients)
      .mockResolvedValue([charlotte]);

    await user.type(
      screen.getByRole('searchbox'),
      searchTerm,
    );

    await waitFor(() => {
      expect(
        ownerClientApi.searchClients,
      ).toHaveBeenLastCalledWith(
        searchTerm,
        expect.any(AbortSignal),
      );
    });

    await screen.findByText('Charlotte Bouchard');

    expect(
      screen.queryByText('Emma Gagnon'),
    ).not.toBeInTheDocument();
  });

  it('displays an empty client list', async () => {
    vi.mocked(ownerClientApi.searchClients)
      .mockResolvedValue([]);

    render(<OwnerClients />);

    expect(
      await screen.findByText('ownerClients.noClients'),
    ).toBeInTheDocument();
  });

  it('displays a client list error', async () => {
    vi.mocked(ownerClientApi.searchClients)
      .mockRejectedValue(new Error('HTTP_500'));

    render(<OwnerClients />);

    expect(
      await screen.findByRole('alert'),
    ).toHaveTextContent('ownerClients.listError');
  });

  it('retries a failed client list request', async () => {
    const user = userEvent.setup();

    vi.mocked(ownerClientApi.searchClients)
      .mockRejectedValueOnce(new Error('HTTP_500'));

    render(<OwnerClients />);

    await screen.findByRole('alert');

    await user.click(
      screen.getByRole('button', {
        name: 'ownerClients.retry',
      }),
    );

    expect(
      await screen.findByText('Charlotte Bouchard'),
    ).toBeInTheDocument();
  });

  it('loads the selected client profile', async () => {
    render(<OwnerClients />);

    await selectCharlotte();

    expect(
      ownerClientApi.getClientProfile,
    ).toHaveBeenCalledWith(
      '1',
      expect.any(AbortSignal),
    );

    expect(
      screen.getByLabelText('ownerClients.fullName'),
    ).toHaveValue('Charlotte Bouchard');

    expect(
      screen.getByLabelText('ownerClients.email'),
    ).toHaveValue('charlotte@example.com');
  });

  it('normalizes existing phone numbers', async () => {
    render(<OwnerClients />);

    await selectCharlotte();

    expect(
      screen.getByLabelText('ownerClients.phone'),
    ).toHaveValue('5145550104');
  });

  it('displays private owner notes', async () => {
    render(<OwnerClients />);

    await selectCharlotte();

    expect(
      screen.getByLabelText('ownerClients.privateNotes'),
    ).toHaveValue('Prefers morning appointments.');
  });

  it('displays appointment history in English', async () => {
    render(<OwnerClients />);

    await selectCharlotte();

    expect(
      screen.getByText('Manicure'),
    ).toBeInTheDocument();

    expect(
      screen.getByText('schedule:statuses.Paid'),
    ).toBeInTheDocument();
  });

  it('displays appointment history in French', async () => {
    mockLanguage('fr');

    render(<OwnerClients />);

    await selectCharlotte();

    expect(
      screen.getByText('Manucure'),
    ).toBeInTheDocument();
  });

  it('displays an empty appointment history', async () => {
    vi.mocked(ownerClientApi.getClientProfile)
      .mockResolvedValue(emmaProfile);

    const user = userEvent.setup();

    render(<OwnerClients />);

    await user.click(
      await screen.findByRole('button', {
        name: /Emma Gagnon/,
      }),
    );

    expect(
      await screen.findByText(
        'ownerClients.noAppointments',
      ),
    ).toBeInTheDocument();
  });

  it('keeps profile fields read-only initially', async () => {
    render(<OwnerClients />);

    await selectCharlotte();

    expect(
      screen.getByLabelText('ownerClients.fullName'),
    ).toHaveAttribute('readonly');

    expect(
      screen.getByLabelText('ownerClients.privateNotes'),
    ).toHaveAttribute('readonly');
  });

  it('enables editing when requested', async () => {
    render(<OwnerClients />);

    await editCharlotte();

    expect(
      screen.getByLabelText('ownerClients.fullName'),
    ).not.toHaveAttribute('readonly');

    expect(
      screen.getByRole('button', {
        name: 'ownerClients.save',
      }),
    ).toBeInTheDocument();
  });

  it('saves updated contact information and notes', async () => {
    render(<OwnerClients />);

    const user = await editCharlotte();

    const name = screen.getByLabelText(
      'ownerClients.fullName',
    );

    const notes = screen.getByLabelText(
      'ownerClients.privateNotes',
    );

    await user.clear(name);
    await user.type(name, 'Charlotte Updated');

    await user.clear(notes);
    await user.type(notes, 'New private notes');

    vi.mocked(ownerClientApi.updateClientProfile)
      .mockResolvedValue({
        ...charlotteProfile,
        fullName: 'Charlotte Updated',
        notes: 'New private notes',
      });

    await user.click(
      screen.getByRole('button', {
        name: 'ownerClients.save',
      }),
    );

    await waitFor(() => {
      expect(
        ownerClientApi.updateClientProfile,
      ).toHaveBeenCalledWith('1', {
        fullName: 'Charlotte Updated',
        email: 'charlotte@example.com',
        phoneNumber: '5145550104',
        notes: 'New private notes',
      });
    });

    expect(
      await screen.findByText(
        'ownerClients.saveSuccess',
      ),
    ).toBeInTheDocument();
  });

  it('allows updating email and phone number', async () => {
    render(<OwnerClients />);

    const user = await editCharlotte();

    const email = screen.getByLabelText(
      'ownerClients.email',
    );

    const phone = screen.getByLabelText(
      'ownerClients.phone',
    );

    await user.clear(email);
    await user.type(email, 'updated@example.com');

    await user.clear(phone);
    await user.type(phone, '5145559999');

    await user.click(
      screen.getByRole('button', {
        name: 'ownerClients.save',
      }),
    );

    await waitFor(() => {
      expect(
        ownerClientApi.updateClientProfile,
      ).toHaveBeenCalledWith(
        '1',
        expect.objectContaining({
          email: 'updated@example.com',
          phoneNumber: '5145559999',
        }),
      );
    });
  });

  it('allows clearing optional fields', async () => {
    render(<OwnerClients />);

    const user = await editCharlotte();

    await user.clear(
      screen.getByLabelText('ownerClients.phone'),
    );

    await user.clear(
      screen.getByLabelText('ownerClients.privateNotes'),
    );

    await user.click(
      screen.getByRole('button', {
        name: 'ownerClients.save',
      }),
    );

    await waitFor(() => {
      expect(
        ownerClientApi.updateClientProfile,
      ).toHaveBeenCalledWith(
        '1',
        expect.objectContaining({
          phoneNumber: null,
          notes: null,
        }),
      );
    });
  });

  it('cancels editing without saving', async () => {
    render(<OwnerClients />);

    const user = await editCharlotte();

    const name = screen.getByLabelText(
      'ownerClients.fullName',
    );

    await user.clear(name);
    await user.type(name, 'Unsaved name');

    await user.click(
      screen.getByRole('button', {
        name: 'ownerClients.cancel',
      }),
    );

    expect(name).toHaveValue('Charlotte Bouchard');
    expect(name).toHaveAttribute('readonly');

    expect(
      ownerClientApi.updateClientProfile,
    ).not.toHaveBeenCalled();
  });

  it('displays an error when saving fails', async () => {
    vi.mocked(ownerClientApi.updateClientProfile)
      .mockRejectedValue(new Error('HTTP_500'));

    render(<OwnerClients />);

    const user = await editCharlotte();

    await user.click(
      screen.getByRole('button', {
        name: 'ownerClients.save',
      }),
    );

    expect(
      await screen.findByRole('alert'),
    ).toHaveTextContent('ownerClients.saveError');

    expect(
      screen.getByLabelText('ownerClients.fullName'),
    ).not.toHaveAttribute('readonly');
  });

  it('displays a profile loading error', async () => {
    vi.mocked(ownerClientApi.getClientProfile)
      .mockRejectedValue(new Error('HTTP_404'));

    const user = userEvent.setup();

    render(<OwnerClients />);

    await user.click(
      await screen.findByRole('button', {
        name: /Charlotte Bouchard/,
      }),
    );

    expect(
      await screen.findByRole('alert'),
    ).toHaveTextContent('ownerClients.profileError');
  });

  it('retries a failed profile request', async () => {
    vi.mocked(ownerClientApi.getClientProfile)
      .mockRejectedValueOnce(new Error('HTTP_500'));

    const user = userEvent.setup();

    render(<OwnerClients />);

    await user.click(
      await screen.findByRole('button', {
        name: /Charlotte Bouchard/,
      }),
    );

    await screen.findByRole('alert');

    await user.click(
      screen.getByRole('button', {
        name: 'ownerClients.retry',
      }),
    );

    expect(
      await screen.findByLabelText(
        'ownerClients.fullName',
      ),
    ).toHaveValue('Charlotte Bouchard');
  });

  it('preserves edits when switching clients is declined', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(false);

    render(<OwnerClients />);

    const user = await editCharlotte();

    await user.click(
      screen.getByRole('button', {
        name: /Emma Gagnon/,
      }),
    );

    expect(window.confirm).toHaveBeenCalled();

    expect(
      screen.getByLabelText('ownerClients.fullName'),
    ).toHaveValue('Charlotte Bouchard');

    expect(
      screen.getByRole('button', {
        name: 'ownerClients.save',
      }),
    ).toBeInTheDocument();
  });

  it('allows switching clients after confirmation', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true);

    render(<OwnerClients />);

    const user = await editCharlotte();

    vi.mocked(ownerClientApi.getClientProfile)
      .mockResolvedValue(emmaProfile);

    await user.click(
      screen.getByRole('button', {
        name: /Emma Gagnon/,
      }),
    );

    await waitFor(() => {
      expect(
        screen.getByLabelText('ownerClients.fullName'),
      ).toHaveValue('Emma Gagnon');
    });
  });

  it('waits for translations to become ready', () => {
    mockLanguage('en', false);

    const { container } = render(<OwnerClients />);

    expect(
      container.querySelector('main'),
    ).toHaveAttribute('aria-busy', 'true');
  });

  it('passes accessibility checks on desktop', async () => {
    const { container } = render(<OwnerClients />);

    await selectCharlotte();

    await expectNoAxeViolations(container);
  });

  it('opens a client profile in a mobile dialog', async () => {
    mockMobile(true);

    render(<OwnerClients />);

    await selectCharlotte();

    const dialog = await screen.findByRole('dialog');

    expect(dialog).toBeInTheDocument();

    expect(
      within(dialog).getByLabelText(
        'ownerClients.fullName',
      ),
    ).toHaveValue('Charlotte Bouchard');
  });

  it('closes the mobile profile and returns to clients', async () => {
    mockMobile(true);

    render(<OwnerClients />);

    const user = await selectCharlotte();

    await user.click(
      screen.getByRole('button', {
        name: 'ownerClients.backToClients',
      }),
    );

    await waitFor(() => {
      expect(
        screen.queryByRole('dialog'),
      ).not.toBeInTheDocument();
    });

    expect(
      screen.getByRole('searchbox'),
    ).toBeInTheDocument();
  });

  it('preserves search results after closing the mobile profile', async () => {
    mockMobile(true);

    const user = userEvent.setup();

    render(<OwnerClients />);

    await screen.findByText('Charlotte Bouchard');

    vi.mocked(ownerClientApi.searchClients)
      .mockResolvedValue([charlotte]);

    await user.type(
      screen.getByRole('searchbox'),
      'Charlotte',
    );

    await waitFor(() => {
      expect(
        ownerClientApi.searchClients,
      ).toHaveBeenLastCalledWith(
        'Charlotte',
        expect.any(AbortSignal),
      );
    });

    await selectCharlotte();

    await user.click(
      screen.getByRole('button', {
        name: 'ownerClients.backToClients',
      }),
    );

    await waitFor(() => {
      expect(
        screen.queryByRole('dialog'),
      ).not.toBeInTheDocument();
    });

    expect(
      screen.getByRole('searchbox'),
    ).toHaveValue('Charlotte');
  });

  it('protects unsaved changes when closing the mobile dialog', async () => {
    mockMobile(true);

    vi.spyOn(window, 'confirm').mockReturnValue(false);

    render(<OwnerClients />);

    const user = await editCharlotte();

    await user.click(
      screen.getByRole('button', {
        name: 'ownerClients.backToClients',
      }),
    );

    expect(window.confirm).toHaveBeenCalled();

    expect(
      screen.getByRole('dialog'),
    ).toBeInTheDocument();
  });

  it('closes the mobile dialog after discarding edits', async () => {
    mockMobile(true);

    vi.spyOn(window, 'confirm').mockReturnValue(true);

    render(<OwnerClients />);

    const user = await editCharlotte();

    await user.click(
      screen.getByRole('button', {
        name: 'ownerClients.backToClients',
      }),
    );

    await waitFor(() => {
      expect(
        screen.queryByRole('dialog'),
      ).not.toBeInTheDocument();
    });

    expect(
      ownerClientApi.updateClientProfile,
    ).not.toHaveBeenCalled();
  });

  it('passes accessibility checks in the mobile dialog', async () => {
    mockMobile(true);

    render(<OwnerClients />);

    await selectCharlotte();

    const dialog = await screen.findByRole('dialog');

    await expectNoAxeViolations(dialog);
  });
});