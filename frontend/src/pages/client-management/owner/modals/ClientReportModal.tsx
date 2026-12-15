import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { ClientReportReason } from '@/pages/client-management/owner/helpers/ownerClientTypes';
import type { CreateClientReport } from '@/pages/client-management/owner/helpers/ownerClientTypes';
import '@/pages/client-management/owner/components/ClientReports.css';

interface ClientReportModalProps {
  clientName: string;
  onClose: () => void;
  onSubmit: (request: CreateClientReport) => Promise<void>;
}

const reportReasons = [
  ClientReportReason.NoShow,
  ClientReportReason.RequestedModification,
  ClientReportReason.DifficultClient,
];

export default function ClientReportModal({
  clientName,
  onClose,
  onSubmit,
}: Readonly<ClientReportModalProps>) {
  const { t } = useTranslation('client', {
    keyPrefix: 'ownerClients.reports',
  });

  const dialogRef = useRef<HTMLDialogElement>(null);

  const [reason, setReason] = useState<ClientReportReason | ''>('');

  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(false);

  useEffect(() => {
    const dialog = dialogRef.current;

    dialog?.showModal();

    return () => {
      dialog?.close();
    };
  }, []);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (reason === '' || submitting) {
      return;
    }

    setSubmitting(true);
    setError(false);

    try {
      await onSubmit({
        reason,
        notes: notes.trim() || null,
      });

      onClose();
    } catch {
      setError(true);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <dialog
      ref={dialogRef}
      className="client-report-modal"
      aria-labelledby="client-report-modal-title"
      aria-describedby="client-report-modal-description"
      onCancel={event => {
        event.preventDefault();

        if (!submitting) {
          onClose();
        }
      }}
    >
      <header className="client-report-modal-header">
        <h2 id="client-report-modal-title">{t('modalTitle')}</h2>

        <button
          type="button"
          className="client-report-close"
          aria-label={t('close')}
          disabled={submitting}
          onClick={onClose}
        >
          Ã—
        </button>
      </header>

      <p id="client-report-modal-description">
        {t('modalDescription', { name: clientName })}
      </p>

      <form onSubmit={handleSubmit}>
        <label htmlFor="client-report-reason">{t('reason')}</label>

        <select
          id="client-report-reason"
          value={reason}
          required
          disabled={submitting}
          onChange={event =>
            setReason(
              event.target.value === ''
                ? ''
                : (Number(event.target.value) as ClientReportReason)
            )
          }
        >
          <option value="" disabled>
            {t('selectReason')}
          </option>

          {reportReasons.map(value => (
            <option key={value} value={value}>
              {t(`reasons.${ClientReportReason[value]}`)}
            </option>
          ))}
        </select>

        <label htmlFor="client-report-notes">{t('notes')}</label>

        <textarea
          id="client-report-notes"
          value={notes}
          maxLength={2000}
          rows={5}
          disabled={submitting}
          placeholder={t('notesPlaceholder')}
          onChange={event => setNotes(event.target.value)}
        />

        <span className="client-report-character-count">
          {notes.length}/2000
        </span>

        {error && (
          <p className="client-report-error" role="alert">
            {t('submitError')}
          </p>
        )}

        <p className="client-report-private-notice">{t('privateNotice')}</p>

        <footer className="client-report-modal-actions">
          <button
            type="button"
            className="client-report-secondary-button"
            disabled={submitting}
            onClick={onClose}
          >
            {t('cancel')}
          </button>

          <button
            type="submit"
            className="client-report-primary-button"
            disabled={reason === '' || submitting}
          >
            {submitting ? t('submitting') : t('submit')}
          </button>
        </footer>
      </form>
    </dialog>
  );
}
