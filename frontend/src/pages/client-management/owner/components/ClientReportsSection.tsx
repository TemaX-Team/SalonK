import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ownerClientApi } from '@/pages/client-management/owner/helpers/ownerClientApi';
import type { ClientReports, CreateClientReport } from '@/pages/client-management/owner/helpers/ownerClientTypes';
import ClientReportModal from '@/pages/client-management/owner/modals/ClientReportModal';
import '@/pages/client-management/owner/components/ClientReports.css';

interface ClientReportsSectionProps {
  clientId: string;
  clientName: string;
}

export default function ClientReportsSection({
  clientId,
  clientName,
}: Readonly<ClientReportsSectionProps>) {
  const { t, i18n } = useTranslation('client', {
    keyPrefix: 'ownerClients.reports',
  });

  const [data, setData] = useState<ClientReports | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [success, setSuccess] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    const controller = new AbortController();

    setLoading(true);
    setLoadError(false);

    ownerClientApi
      .getClientReports(clientId, controller.signal)
      .then(result => {
        if (!controller.signal.aborted) {
          setData(result);
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setLoadError(true);
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      });

    return () => controller.abort();
  }, [clientId, reloadKey]);

  async function handleCreateReport(request: CreateClientReport) {
    await ownerClientApi.createClientReport(clientId, request);

    setSuccess(true);
    setReloadKey(previous => previous + 1);
  }

  function formatDate(value: string) {
    return new Intl.DateTimeFormat(
      i18n.language.startsWith('fr') ? 'fr-CA' : 'en-CA',
      {
        dateStyle: 'long',
        timeStyle: 'short',
        timeZone: 'America/Toronto',
      }
    ).format(new Date(value));
  }

  return (
    <section
      className="client-reports-section"
      aria-labelledby="client-reports-title"
      aria-busy={loading}
    >
      <header className="client-reports-header">
        <h3 id="client-reports-title">{t('title')}</h3>

        <button
          type="button"
          className="client-report-primary-button"
          onClick={() => {
            setSuccess(false);
            setModalOpen(true);
          }}
        >
          {t('reportClient')}
        </button>
      </header>

      <p className="client-report-private-notice">{t('privateNotice')}</p>

      {success && (
        <p className="client-report-success" role="status">
          {t('success')}
        </p>
      )}

      {loading && <p role="status">{t('loading')}</p>}

      {!loading && loadError && (
        <div className="client-report-error" role="alert">
          <p>{t('loadError')}</p>

          <button
            type="button"
            className="client-report-secondary-button"
            onClick={() => setReloadKey(previous => previous + 1)}
          >
            {t('retry')}
          </button>
        </div>
      )}

      {!loading && !loadError && data && (
        <>
          <div className="client-reports-counter">
            <span>{t('totalReports')}</span>
            <strong>{data.totalReports}</strong>
          </div>

          {data.reports.length === 0 ? (
            <p className="client-reports-empty">{t('noReports')}</p>
          ) : (
            <ul className="client-reports-list">
              {data.reports.map(report => (
                <li key={report.clientReportId} className="client-report-card">
                  <div className="client-report-card-header">
                    <strong className="client-report-reason">
                      {t(`reasons.${report.reason}`, {
                        defaultValue: report.reason,
                      })}
                    </strong>

                    <time dateTime={report.createdAt}>
                      {formatDate(report.createdAt)}
                    </time>
                  </div>

                  {report.notes && (
                    <p className="client-report-notes">{report.notes}</p>
                  )}
                </li>
              ))}
            </ul>
          )}
        </>
      )}

      {modalOpen && (
        <ClientReportModal
          clientName={clientName}
          onClose={() => setModalOpen(false)}
          onSubmit={handleCreateReport}
        />
      )}
    </section>
  );
}
