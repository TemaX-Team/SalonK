import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { getRequiredWaivers, type RequiredWaiver, type SignedWaiver } from '../waiversApi';
import WaiverCard from './WaiverCard';
import './WaiverSigning.css';

export interface WaiverSigningStepProps {
  /** The services the client picked: their waivers are the ones to sign. */
  serviceIds: number[];
  /** Called with true once every required waiver is signed, false otherwise. */
  onReadyChange?: (ready: boolean) => void;
}

type LoadState =
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'loaded'; waivers: RequiredWaiver[] };

/**
 * Fill out waiver: the booking step where the client reads and signs each waiver
 * their selected services require. A waiver whose current version they already
 * signed (for an earlier appointment) is shown as signed and not asked again.
 * The page remounts it (key) when the selected services change.
 */
export default function WaiverSigningStep({ serviceIds, onReadyChange }: WaiverSigningStepProps) {
  const { t } = useTranslation('client', { keyPrefix: 'waivers' });
  const [state, setState] = useState<LoadState>({ status: 'loading' });
  const [reload, setReload] = useState(0);
  const [outdated, setOutdated] = useState(false);
  const servicesKey = serviceIds.join(',');

  useEffect(() => {
    let active = true;

    getRequiredWaivers(servicesKey ? servicesKey.split(',').map(Number) : [])
      .then(waivers => {
        if (active) setState({ status: 'loaded', waivers });
      })
      .catch(() => {
        if (active) setState({ status: 'error' });
      });

    return () => {
      active = false;
    };
  }, [servicesKey, reload]);

  const ready = state.status === 'loaded' && state.waivers.every(waiver => waiver.signed);

  useEffect(() => {
    onReadyChange?.(ready);
  }, [ready, onReadyChange]);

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
  }

  function versionChanged() {
    setOutdated(true);
    loadAgain();
  }

  return (
    <div className="waiver-signing">
      {outdated && (
        <p role="alert" className="alert alert-warning">
          {t('errors.outdated')}
        </p>
      )}

      {state.status === 'loading' && <p role="status">{t('loading')}</p>}

      {state.status === 'error' && (
        <>
          <p role="alert" className="alert alert-danger">
            {t('loadError')}
          </p>
          <button type="button" className="btn btn-outline-dark" onClick={loadAgain}>
            {t('retry')}
          </button>
        </>
      )}

      {state.status === 'loaded' && (
        <>
          {!ready && <p className="text-muted">{t('intro')}</p>}
          {state.waivers.map(waiver => (
            <WaiverCard
              key={`${waiver.waiverId}-${waiver.versionNumber}`}
              waiver={waiver}
              onSigned={signed}
              onOutdated={versionChanged}
            />
          ))}
        </>
      )}
    </div>
  );
}
