import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ownerClientApi } from '@/pages/client-management/owner/helpers/ownerClientApi';
import type { OwnerClientSummary } from '@/pages/client-management/owner/helpers/ownerClientTypes';

type SearchState =
  | { status: 'loading' }
  | { status: 'loaded'; clients: OwnerClientSummary[] }
  | { status: 'error' };

interface ClientPickerProps {
  value: OwnerClientSummary | null;
  onChange: (client: OwnerClientSummary | null) => void;
}

/**
 * SLK-27: when the owner books (e.g. for a client on the phone), they first
 * pick the client. Uses the owner's client search (SLK-45).
 */
export default function ClientPicker({ value, onChange }: ClientPickerProps) {
  const { t } = useTranslation('client');
  const [term, setTerm] = useState('');
  const [search, setSearch] = useState<SearchState>({ status: 'loading' });

  useEffect(() => {
    if (value) {
      return;
    }

    const controller = new AbortController();
    // Wait until the owner stops typing.
    const timer = window.setTimeout(() => {
      ownerClientApi
        .searchClients(term, controller.signal)
        .then(clients => {
          if (!controller.signal.aborted) {
            setSearch({ status: 'loaded', clients });
          }
        })
        .catch(() => {
          if (!controller.signal.aborted) {
            setSearch({ status: 'error' });
          }
        });
    }, 250);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [term, value]);

  if (value) {
    return (
      <div className="book-client-chosen">
        <p>
          <strong>{value.fullName}</strong>
          {value.email && <span className="text-muted"> Â· {value.email}</span>}
          <span className="text-muted"> Â· {value.phoneNumber}</span>
        </p>
        <button
          type="button"
          className="btn btn-outline-dark btn-sm"
          onClick={() => onChange(null)}
        >
          {t('book.client.change')}
        </button>
      </div>
    );
  }

  return (
    <div className="book-client-picker">
      <label htmlFor="book-client-search" className="form-label">
        {t('book.client.search')}
      </label>
      <input
        id="book-client-search"
        type="search"
        className="form-control"
        placeholder={t('book.client.searchPlaceholder')}
        value={term}
        onChange={event => {
          setSearch({ status: 'loading' });
          setTerm(event.target.value);
        }}
      />

      <div aria-live="polite">
        {search.status === 'loading' && <p role="status">{t('book.client.loading')}</p>}
        {search.status === 'error' && (
          <div className="alert alert-danger" role="alert">
            {t('book.client.error')}
          </div>
        )}
        {search.status === 'loaded' && search.clients.length === 0 && (
          <p>{t('book.client.none')}</p>
        )}
      </div>

      {search.status === 'loaded' && search.clients.length > 0 && (
        <ul className="book-client-list" aria-label={t('book.client.results')}>
          {search.clients.slice(0, 8).map(client => (
            <li key={client.clientId}>
              <button
                type="button"
                className="book-client-option"
                onClick={() => onChange(client)}
              >
                <strong>{client.fullName}</strong>
                <span>{client.email ?? client.phoneNumber}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
