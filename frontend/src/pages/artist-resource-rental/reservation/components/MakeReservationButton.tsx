
import { useState } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import { ApiError } from '@/shared/api/apiClient';

import AddReservationModal from '../modals/AddReservationModal';
import { getCurrentArtist } from '../helpers/resourceScheduleApi';

import './MakeReservationButton.css';

interface MakeReservationButtonProps {
  onOpen?: () => void;
}

export default function MakeReservationButton({
  onOpen,
}: MakeReservationButtonProps) {
  const { t, i18n } = useTranslation('reservation');

  const [artistId, setArtistId] = useState<number | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleOpen() {
    if (loading) return;

    setLoading(true);
    setError(null);

    try {
      const artist = await getCurrentArtist();

      setArtistId(artist.artistId);
      onOpen?.();
    } catch (cause) {
      let errorCode = 'UNKNOWN';

      if (cause instanceof ApiError) {
        if (cause.status === 401 || cause.status === 403) {
          errorCode = 'UNAUTHORIZED';
        }

        try {
          const body = JSON.parse(cause.responseBody);

          if (
            typeof body?.code === 'string' &&
            /^[A-Z_]+$/.test(body.code) &&
            i18n.exists(`errors.${body.code}`, {
              ns: 'reservation',
            })
          ) {
            errorCode = body.code;
          }
        } catch {
          // Keep the fallback error code.
        }
      }

      setError(errorCode);
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      <div className="make-reservation-button-container">
        <button
          type="button"
          className="make-reservation-button"
          onClick={handleOpen}
          disabled={loading}
        >
          <span aria-hidden="true">+</span>

          {loading
            ? t('actions.loadingArtist')
            : t('actions.makeReservation')}
        </button>

        {error && (
          <p
            className="make-reservation-button-error"
            role="alert"
          >
            {t(`errors.${error}`)}
          </p>
        )}
      </div>

      {artistId !== null &&
        createPortal(
          <AddReservationModal
            artistId={artistId}
            onClose={() => setArtistId(null)}
            onReservationCreated={() => {
              window.dispatchEvent(
                new Event('salonk:reservation-created'),
              );
            }}
          />,
          document.body,
        )}
    </>
  );
}
