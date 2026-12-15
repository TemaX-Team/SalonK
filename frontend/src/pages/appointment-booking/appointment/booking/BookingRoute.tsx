import { useAuth0 } from '@auth0/auth0-react';
import { useTranslation } from 'react-i18next';
import { RequireRole } from '@/auth/RequireRole';
import { useAuth } from '@/auth/AuthContext';
import { ROLES } from '@/auth/roles';
import BookAppointmentPage from './BookAppointmentPage';

/**
 * SLK-27: /book. Clients book for themselves and the owner books for a
 * client. A visitor who is not signed in is invited to sign in or create an
 * account (instead of "access denied"); artists are refused.
 */
export default function BookingRoute() {
  const { isLoading, isAuthenticated } = useAuth();

  if (!isLoading && !isAuthenticated) {
    return <BookSignInPrompt />;
  }

  return (
    <RequireRole roles={[ROLES.Client, ROLES.Owner]}>
      <BookAppointmentPage />
    </RequireRole>
  );
}

function BookSignInPrompt() {
  const { t } = useTranslation('client');
  const { loginWithRedirect } = useAuth0();

  return (
    <main className="container py-5 text-center">
      <section aria-labelledby="book-sign-in-title">
        <h1 id="book-sign-in-title">{t('book.title')}</h1>
        <p>{t('book.signIn.text')}</p>
        <div className="d-flex flex-wrap justify-content-center gap-2">
          <button
            type="button"
            className="btn btn-dark"
            onClick={() =>
              void loginWithRedirect({ authorizationParams: { screen_hint: 'signup' } })
            }
          >
            {t('book.signIn.signUp')}
          </button>
          <button
            type="button"
            className="btn btn-outline-dark"
            onClick={() => void loginWithRedirect()}
          >
            {t('book.signIn.signIn')}
          </button>
        </div>
      </section>
    </main>
  );
}
