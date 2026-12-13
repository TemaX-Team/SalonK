
import { useState } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import { ApiError } from '@/shared/api/apiClient';
import { useAuth } from '@/auth/AuthContext';
import { ROLES } from '@/auth/roles';

import {
  getCurrentArtist,
  getArtists,
  type ArtistSelection,
} from '../helpers/resourceScheduleApi';

import AddReservationModal from '../modals/AddReservationModal';
import './MakeReservationButton.css';

interface MakeReservationButtonProps {
  onOpen?: () => void;
}

export default function MakeReservationButton({
  onOpen,
}: MakeReservationButtonProps) {
  const { t, i18n } = useTranslation('reservation');
  const { role } = useAuth();

  const isOwner = role === ROLES.Owner;

  const [isOpen, setIsOpen] = useState(false);
  const [artistId, setArtistId] = useState<number | null>(null);
  const [artists, setArtists] = useState<ArtistSelection[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleOpen() {
    if (loading || isOpen) return;

    setLoading(true);
    setError(null);
    setArtistId(null);
    setArtists([]);

    try {
      if (isOwner) {
        const availableArtists = await getArtists();

        setArtists(availableArtists);
      } else {
        const artist = await getCurrentArtist();

        setArtistId(artist.artistId);
      }

      setIsOpen(true);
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

  function handleClose() {
    setIsOpen(false);
    setArtistId(null);
    setArtists([]);
    setError(null);
  }

  function handleReservationCreated() {
    window.dispatchEvent(
      new Event('salonk:reservation-created'),
    );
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

      {isOpen &&
        createPortal(
          <AddReservationModal
            artistId={artistId ?? undefined}
            artists={artists}
            isOwner={isOwner}
            onClose={handleClose}
            onReservationCreated={handleReservationCreated}
          />,
          document.body,
        )}
    </>
  );
}
