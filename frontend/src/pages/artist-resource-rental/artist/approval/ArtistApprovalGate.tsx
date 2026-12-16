import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { useAuth } from '@/auth/AuthContext';
import { ROLES } from '@/auth/roles';
import { ApiError } from '@/shared/api/apiClient';
import { getCurrentArtist } from '@/pages/artist-resource-rental/reservation/helpers/resourceScheduleApi';

type ApprovalState = 'checking' | 'approved' | 'pending' | 'error';

/**
 * SLK-64 Authorize artist: an Artist only sees their pages once the owner approved
 * their account. Until then they get an "awaiting approval" page (the API refuses
 * them anyway). The Owner is not affected. Put it inside RequireRole.
 */
export default function ArtistApprovalGate({ children }: { children: ReactNode }) {
  const { role } = useAuth();
  const { t } = useTranslation('artist');
  const isArtist = role === ROLES.Artist;
  const [state, setState] = useState<ApprovalState>(isArtist ? 'checking' : 'approved');
  const [attempt, setAttempt] = useState(0);

  const retry = useCallback(() => setAttempt(previous => previous + 1), []);

  useEffect(() => {
    if (!isArtist) return;

    const controller = new AbortController();
    setState('checking');

    getCurrentArtist(controller.signal)
      .then(() => setState('approved'))
      .catch(error => {
        if (controller.signal.aborted) return;
        // 403 ARTIST_NOT_AUTHORIZED: not approved; 404: the account isn't set up yet.
        setState(
          error instanceof ApiError && (error.status === 403 || error.status === 404)
            ? 'pending'
            : 'error',
        );
      });

    return () => controller.abort();
  }, [isArtist, attempt]);

  if (state === 'approved') {
    return <>{children}</>;
  }

  if (state === 'checking') {
    return (
      <main className="container py-5 text-center">
        <p role="status">{t('approval.checking')}</p>
      </main>
    );
  }

  if (state === 'error') {
    return (
      <main className="container py-5 text-center">
        <section role="alert">
          <p>{t('approval.error')}</p>
          <button type="button" className="btn btn-outline-dark" onClick={retry}>
            {t('approval.retry')}
          </button>
        </section>
      </main>
    );
  }

  return (
    <main className="container py-5 text-center">
      <section aria-labelledby="artist-pending-title">
        <h1 id="artist-pending-title">{t('approval.title')}</h1>
        <p>{t('approval.message')}</p>
        <p>{t('approval.next')}</p>
        <Link to="/" className="btn btn-outline-dark">
          {t('approval.backHome')}
        </Link>
      </section>
    </main>
  );
}
