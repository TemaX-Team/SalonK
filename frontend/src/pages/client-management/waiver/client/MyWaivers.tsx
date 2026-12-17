import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { getMySignedWaivers, waiverBody, waiverTitle, type SignedWaiver } from '../waiversApi';
import { formatSignedDate } from './waiverDates';
import './WaiverSigning.css';

type LoadState =
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'loaded'; signedWaivers: SignedWaiver[] };

export interface MyWaiversProps {
  /** Changes when a waiver was just signed elsewhere on the page: the list loads again. */
  refreshKey?: number;
}

/**
 * Fill out waiver: the waivers the client signed, on their profile, newest first.
 * Each shows the version, when and by what name it was signed, and on request
 * the exact text of the version signed.
 */
export default function MyWaivers({ refreshKey = 0 }: MyWaiversProps) {
  const { t, i18n } = useTranslation('client', { keyPrefix: 'waivers' });
  const language = i18n.language;
  const [state, setState] = useState<LoadState>({ status: 'loading' });
  const [reload, setReload] = useState(0);

  useEffect(() => {
    let active = true;

    getMySignedWaivers()
      .then(signedWaivers => {
        if (active) setState({ status: 'loaded', signedWaivers });
      })
      .catch(() => {
        if (active) setState({ status: 'error' });
      });

    return () => {
      active = false;
    };
  }, [reload, refreshKey]);

  function loadAgain() {
    setState({ status: 'loading' });
    setReload(count => count + 1);
  }

  return (
    <section className="owner-clients-panel waiver-profile-panel my-waivers" aria-labelledby="my-waivers-title">
      <h2 id="my-waivers-title">{t('mine.title')}</h2>

      {state.status === 'loading' && <p role="status">{t('loading')}</p>}

      {state.status === 'error' && (
        <>
          <p role="alert">{t('loadError')}</p>
          <button type="button" className="owner-clients-secondary" onClick={loadAgain}>
            {t('retry')}
          </button>
        </>
      )}

      {state.status === 'loaded' && state.signedWaivers.length === 0 && <p>{t('mine.empty')}</p>}

      {state.status === 'loaded' && state.signedWaivers.length > 0 && (
        <ul className="my-waivers__list" aria-labelledby="my-waivers-title">
          {state.signedWaivers.map(signedWaiver => (
            <li key={signedWaiver.signedWaiverId} className="my-waivers__item">
              <h3 className="my-waivers__title">{waiverTitle(signedWaiver, language)}</h3>
              <p className="my-waivers__meta">{t('mine.version', { number: signedWaiver.templateVersion })}</p>
              <p className="my-waivers__meta">
                {t('mine.signedBy', {
                  date: formatSignedDate(signedWaiver.signedDate, language),
                  name: signedWaiver.signature,
                })}
              </p>
              <details>
                <summary>{t('mine.read')}</summary>
                <p className="my-waivers__body">{waiverBody(signedWaiver, language)}</p>
              </details>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
