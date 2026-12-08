import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';

export type AccessDeniedReason = 'notSignedIn' | 'forbidden';

export default function AccessDenied({
  reason = 'forbidden',
}: {
  reason?: AccessDeniedReason;
}) {
  const { t } = useTranslation('auth');

  return (
    <main className="container py-5 text-center">
      <section role="alert" aria-labelledby="access-denied-title">
        <h1 id="access-denied-title">{t('accessDenied.title')}</h1>
        <p>{t(`accessDenied.${reason}`)}</p>
        <Link to="/" className="btn btn-outline-dark">
          {t('accessDenied.backHome')}
        </Link>
      </section>
    </main>
  );
}
