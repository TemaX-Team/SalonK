import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import ClientReportsSection from '@/pages/client-management/owner/components/ClientReportsSection';
import { ownerClientApi } from '@/pages/client-management/owner/helpers/ownerClientApi';
import type { ClientReports } from '@/pages/client-management/owner/helpers/ownerClientTypes';

const language = vi.hoisted(() => ({
  value: 'en',
}));

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string) => key,
    i18n: { language: language.value },
  }),
}));

vi.mock('@/pages/client-management/owner/helpers/ownerClientApi', () => ({
  ownerClientApi: {
    getClientReports: vi.fn(),
    createClientReport: vi.fn(),
  },
}));

vi.mock('@/pages/client-management/owner/modals/ClientReportModal', () => ({
  default: ({
    onClose,
    onSubmit,
  }: {
    onClose: () => void;
    onSubmit: (request: {
      reason: number;
      notes: string | null;
    }) => Promise<void>;
  }) => (
    <div role="dialog">
      <button onClick={onClose}>closeModal</button>

      <button
        onClick={async () => {
          await onSubmit({
            reason: 1,
            notes: 'Test report',
          });

          onClose();
        }}
      >
        submitModal
      </button>
    </div>
  ),
}));

const emptyReports: ClientReports = {
  clientId: '1',
  totalReports: 0,
  reports: [],
  isFlagged: false,
  flagThreshold: 3,
};

const populatedReports: ClientReports = {
  clientId: '1',
  totalReports: 2,
  isFlagged: false,
  flagThreshold: 3,
  reports: [
    {
      clientReportId: '2',
      reason: 'DifficultClient',
      notes: 'Test report',
      createdAt: '2026-12-14T20:00:00Z',
    },
    {
      clientReportId: '1',
      reason: 'NoShow',
      notes: null,
      createdAt: '2026-12-13T20:00:00Z',
    },
  ],
};

describe('ClientReportsSection', () => {
  beforeEach(() => {
    vi.resetAllMocks();

    language.value = 'en';

    vi.mocked(ownerClientApi.getClientReports)
      .mockResolvedValue(emptyReports);
  });

  it('SLK-47 displays the automatic flagging threshold', async () => {
    setup();
    expect(await screen.findByText('threshold')).toBeInTheDocument();
  });

    it('SLK-47 does not display a warning below the threshold', async () => {
      vi.mocked(ownerClientApi.getClientReports).mockResolvedValue(
        populatedReports
      );

      setup();

      await screen.findByText('2');

      expect(screen.queryByText('warningTitle')).not.toBeInTheDocument();

      expect(screen.queryByText('flagged')).not.toBeInTheDocument();
    });

    it('SLK-47 displays a warning for a flagged client', async () => {
      vi.mocked(ownerClientApi.getClientReports).mockResolvedValue({
        ...populatedReports,
        totalReports: 3,
        isFlagged: true,
        flagThreshold: 3,
        reports: [
          ...populatedReports.reports,
          {
            clientReportId: '3',
            reason: 'NoShow',
            notes: null,
            createdAt: '2026-12-14T21:00:00Z',
          },
        ],
      });

      setup();

      expect(await screen.findByText('warningTitle')).toBeInTheDocument();

      expect(screen.getByText('warningDescription')).toBeInTheDocument();

      expect(screen.getByText('flagged')).toBeInTheDocument();

      expect(screen.getByText('3')).toBeInTheDocument();
    });

    it('SLK-47 automatically displays the flag after the third report', async () => {
      const onReportCreated = vi.fn();

      const newReport = {
        clientReportId: '3',
        reason: 'NoShow',
        notes: 'Third report',
        createdAt: '2026-12-14T21:00:00Z',
      };

      vi.mocked(ownerClientApi.getClientReports)
        .mockResolvedValueOnce(populatedReports)
        .mockResolvedValueOnce({
          ...populatedReports,
          totalReports: 3,
          isFlagged: true,
          flagThreshold: 3,
          reports: [newReport, ...populatedReports.reports],
        });

      vi.mocked(ownerClientApi.createClientReport).mockResolvedValue(newReport);

      render(
        <ClientReportsSection
          clientId="1"
          clientName="Maria Garcia"
          onReportCreated={onReportCreated}
        />
      );

      await screen.findByText('2');

      expect(screen.queryByText('warningTitle')).not.toBeInTheDocument();

      fireEvent.click(
        screen.getByRole('button', {
          name: 'reportClient',
        })
      );

      fireEvent.click(
        screen.getByRole('button', {
          name: 'submitModal',
        })
      );

      expect(await screen.findByText('warningTitle')).toBeInTheDocument();

      expect(screen.getByText('flagged')).toBeInTheDocument();

      expect(screen.getByText('3')).toBeInTheDocument();

      expect(onReportCreated).toHaveBeenCalledTimes(1);
    });

  function setup() {
    return render(
      <ClientReportsSection clientId="1" clientName="Maria Garcia" />
    );
  }

  it('loads reports for the selected client', async () => {
    setup();

    await screen.findByText('noReports');

    expect(ownerClientApi.getClientReports).toHaveBeenCalledWith(
      '1',
      expect.any(AbortSignal)
    );
  });

  it('displays a loading indicator', () => {
    vi.mocked(ownerClientApi.getClientReports).mockImplementation(
      () => new Promise(() => {})
    );

    setup();

    expect(screen.getByText('loading')).toBeInTheDocument();
  });

  it('displays an empty history and zero reports', async () => {
    setup();

    expect(await screen.findByText('noReports')).toBeInTheDocument();

    expect(screen.getByText('0')).toBeInTheDocument();
  });

  it('displays the total and report history', async () => {
    vi.mocked(ownerClientApi.getClientReports).mockResolvedValue(
      populatedReports
    );

    setup();

    expect(
      await screen.findByText('reasons.DifficultClient')
    ).toBeInTheDocument();

    expect(screen.getByText('reasons.NoShow')).toBeInTheDocument();

    expect(screen.getByText('2')).toBeInTheDocument();
    expect(screen.getByText('Test report')).toBeInTheDocument();
  });

  it('displays the private report notice', () => {
    setup();

    expect(screen.getByText('privateNotice')).toBeInTheDocument();
  });

  it('displays errors when loading fails', async () => {
    vi.mocked(ownerClientApi.getClientReports).mockRejectedValueOnce(
      new Error('API error')
    );

    setup();

    expect(await screen.findByRole('alert')).toHaveTextContent('loadError');
  });

  it('retries after a failed request', async () => {
    vi.mocked(ownerClientApi.getClientReports)
      .mockRejectedValueOnce(new Error('API error'))
      .mockResolvedValueOnce(emptyReports);

    setup();

    fireEvent.click(await screen.findByRole('button', { name: 'retry' }));

    expect(await screen.findByText('noReports')).toBeInTheDocument();

    expect(ownerClientApi.getClientReports).toHaveBeenCalledTimes(2);
  });

  it('opens and closes the report modal', async () => {
    setup();

    await screen.findByText('noReports');

    fireEvent.click(screen.getByRole('button', { name: 'reportClient' }));

    expect(screen.getByRole('dialog')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'closeModal' }));

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('creates a report and refreshes the history', async () => {
    vi.mocked(ownerClientApi.getClientReports)
      .mockResolvedValueOnce(emptyReports)
      .mockResolvedValueOnce(populatedReports);

    vi.mocked(ownerClientApi.createClientReport).mockResolvedValue(
      populatedReports.reports[0]
    );

    setup();

    await screen.findByText('noReports');

    fireEvent.click(screen.getByRole('button', { name: 'reportClient' }));

    fireEvent.click(screen.getByRole('button', { name: 'submitModal' }));

    await waitFor(() => {
      expect(ownerClientApi.createClientReport).toHaveBeenCalledWith('1', {
        reason: 1,
        notes: 'Test report',
      });
    });

    expect(await screen.findByText('success')).toBeInTheDocument();

    expect(
      await screen.findByText('reasons.DifficultClient')
    ).toBeInTheDocument();

    expect(screen.getByText('2')).toBeInTheDocument();

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'reportClient' }));

    expect(screen.queryByText('success')).not.toBeInTheDocument();
  });

  it('formats report dates in French', async () => {
    language.value = 'fr';

    vi.mocked(ownerClientApi.getClientReports).mockResolvedValue(
      populatedReports
    );

    setup();

    await screen.findByText('reasons.NoShow');

    const expected = new Intl.DateTimeFormat('fr-CA', {
      dateStyle: 'long',
      timeStyle: 'short',
      timeZone: 'America/Toronto',
    }).format(new Date(populatedReports.reports[0].createdAt));

    expect(screen.getByText(expected)).toBeInTheDocument();
  });

  it('aborts pending requests on unmount', () => {
    const { unmount } = setup();

    const signal = vi.mocked(ownerClientApi.getClientReports).mock.calls[0][1];

    unmount();

    expect(signal?.aborted).toBe(true);
  });

  it('reloads reports when the client changes', async () => {
    const { rerender } = setup();

    await screen.findByText('noReports');

    rerender(<ClientReportsSection clientId="2" clientName="Another Client" />);

    await waitFor(() => {
      expect(ownerClientApi.getClientReports).toHaveBeenCalledWith(
        '2',
        expect.any(AbortSignal)
      );
    });
  });
});

