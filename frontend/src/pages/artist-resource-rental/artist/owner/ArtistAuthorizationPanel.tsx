import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ownerArtistApi } from './ownerArtistApi';
import './ArtistAuthorizationPanel.css';

interface ArtistAuthorizationPanelProps {
  artistId: string;
  name: string;
  isAuthorized: boolean;
  /** Called after a change so the artist list can show the new status. */
  onChanged: () => void;
}

/**
 * SLK-64 Authorize artist: shows whether the owner approved this artist and lets
 * her approve them, or remove the approval (after confirming). Removing it keeps
 * the artist's existing reservations; they just can't use the app until approved again.
 */
export default function ArtistAuthorizationPanel({
  artistId,
  name,
  isAuthorized: initiallyAuthorized,
  onChanged,
}: ArtistAuthorizationPanelProps) {
  const { t } = useTranslation('artist');
  const [isAuthorized, setIsAuthorized] = useState(initiallyAuthorized);
  const [confirmingRemoval, setConfirmingRemoval] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<'approved' | 'removed' | null>(null);
  const [failed, setFailed] = useState(false);

  async function change(authorize: boolean) {
    setSaving(true);
    setFailed(false);
    setMessage(null);

    try {
      const profile = await ownerArtistApi.setArtistAuthorization(artistId, authorize);
      setIsAuthorized(profile.isAuthorized);
      setMessage(profile.isAuthorized ? 'approved' : 'removed');
      setConfirmingRemoval(false);
      onChanged();
    } catch {
      setFailed(true);
    } finally {
      setSaving(false);
    }
  }

  const key = (suffix: string) => `ownerArtists.authorization.${suffix}`;

  return (
    <section className="artist-authorization" aria-labelledby="artist-authorization-title">
      <h3 id="artist-authorization-title">{t(key('title'))}</h3>

      <p className="artist-authorization-status">
        {t(key('statusLabel'))}{' '}
        <strong
          className={
            'artist-authorization-badge' + (isAuthorized ? ' is-approved' : ' is-pending')
          }
        >
          {isAuthorized ? t(key('approved')) : t(key('pending'))}
        </strong>
      </p>
      <p className="artist-authorization-help">
        {isAuthorized ? t(key('approvedHelp')) : t(key('pendingHelp'))}
      </p>

      {message && (
        <p role="status" className="artist-authorization-success">
          {t(key(message === 'approved' ? 'approvedMessage' : 'removedMessage'), { name })}
        </p>
      )}

      {failed && (
        <p role="alert" className="artist-authorization-error">
          {t(key('error'))}
        </p>
      )}

      {!isAuthorized && (
        <button
          type="button"
          className="owner-clients-primary"
          disabled={saving}
          onClick={() => void change(true)}
        >
          {saving ? t(key('saving')) : t(key('approve'))}
        </button>
      )}

      {isAuthorized && !confirmingRemoval && (
        <button
          type="button"
          className="owner-clients-secondary"
          disabled={saving}
          onClick={() => {
            setMessage(null);
            setConfirmingRemoval(true);
          }}
        >
          {t(key('remove'))}
        </button>
      )}

      {isAuthorized && confirmingRemoval && (
        <div className="artist-authorization-confirm" role="group" aria-labelledby="artist-authorization-confirm-text">
          <p id="artist-authorization-confirm-text">{t(key('confirmRemove'), { name })}</p>
          <div className="artist-authorization-actions">
            <button
              type="button"
              className="owner-clients-primary"
              disabled={saving}
              onClick={() => void change(false)}
            >
              {saving ? t(key('saving')) : t(key('confirm'))}
            </button>
            <button
              type="button"
              className="owner-clients-secondary"
              disabled={saving}
              onClick={() => setConfirmingRemoval(false)}
            >
              {t(key('cancel'))}
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
