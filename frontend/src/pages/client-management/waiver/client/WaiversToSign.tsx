import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { getPendingWaivers, type PendingWaiver, type SignedWaiver } from '../waiversApi';
import WaiverCard from './WaiverCard';
import { formatSignedDate } from './waiverDates';
import './WaiverSigning.css';

export interface WaiversToSignProps {
  /** Called after each waiver is signed, so the profile can list it with the signed ones. */
  onSigned?: () => void;
}

type LoadState =
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'loaded'; waivers: PendingWaiver[] };

/**
 * Fill out waiver: on the client's profile, the waivers to sign before their
 * upcoming appointments. The owner can book by phone without them signed; the
 * client signs them here. Nothing is shown when there is nothing to sign.
 * A waiver just signed stays, marked as signed, until the page is reloaded.
 */
export default function WaiversToSign({ onSigned }: WaiversToSignProps) {
  const { t, i18n } = useTranslation('client', { keyPrefix: 'waivers' });
  const language = i18n.language;
  const [state, setState] = useState<LoadState>({ status: 'loading' });
  const [reload, setReload] = useState(0);
  const [outdated, setOutdated] = useState(false);

  useEffect(() => {
    let active = true;

    getPendingWaivers()
      .then(waivers => {
        if (active) setState({ status: 'loaded', waivers });
      })
      .catch(() => {
        if (active) setState({ status: 'error' });
      });

    return () => {
      active = false;
    };
  }, [reload]);

  function loadAgain() {
    setState({ status: 'loading' });
    setReload(count => count + 1);
  }

  function signed(signedWaiver: SignedWaiver) {
    setOutdated(false);
    setState(current =>
      current.status === 'loaded'
        ? {
            status: 'loaded',
            waivers: current.waivers.map(waiver =>
              waiver.waiverId === signedWaiver.waiverId && waiver.versionNumber === signedWaiver.templateVersion
                ? { ...waiver, signed: true, signedDate: signedWaiver.signedDate }
                : waiver,
            ),
          }
        : current,
    );
    onSigned?.();
  }

  function versionChanged() {
    setOutdated(true);
    loadAgain();
  }

  // While loading, or with nothing to sign, the profile shows no empty section.
  if (state.status === 'loading' && !outdated) return null;
  if (state.status === 'loaded' && state.waivers.length === 0 && !outdated) return null;

  return (
    <section
      className="owner-clients-panel waiver-profile-panel waiver-signing waiver-signing--profile"
      aria-labelledby="waivers-to-sign-title"
    >
      <h2 id="waivers-to-sign-title">{t('pending.title')}</h2>

      {outdated && (
        <p role="alert" className="alert alert-warning">
          {t('errors.outdated')}
        </p>
      )}

      {state.status === 'loading' && <p role="status">{t('loading')}</p>}

      {state.status === 'error' && (
        <>
          <p role="alert">{t('loadError')}</p>
          <button type="button" className="owner-clients-secondary" onClick={loadAgain}>
            {t('retry')}
          </button>
        </>
      )}

      {state.status === 'loaded' && (
        <>
          <p>{t('pending.intro')}</p>
          {state.waivers.map(waiver => (
            <WaiverCard
              key={`${waiver.waiverId}-${waiver.versionNumber}`}
              waiver={waiver}
              onSigned={signed}
              onOutdated={versionChanged}
              note={t('pending.neededBy', { date: formatSignedDate(waiver.neededBy, language) })}
            />
          ))}
        </>
      )}
    </section>
  );
}
