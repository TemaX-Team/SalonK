import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useAuth } from '@/auth/AuthContext';
import { ApiError, getMyAppointments } from './clientApi';
import type { ClientAppointment } from './clientTypes';

type ScheduleState =
  | { status: 'loading' }
  | { status: 'loaded'; items: ClientAppointment[] }
  | { status: 'error'; code: string };

export default function ClientSchedule() {
  const { t, i18n } = useTranslation(['client', 'auth']);
  const { getAccessToken } = useAuth();
  const [state, setState] = useState<ScheduleState>({ status: 'loading' });

  const isFrench = i18n.language.startsWith('fr');
  const locale = isFrench ? 'fr-CA' : 'en-CA';

  useEffect(() => {
    const controller = new AbortController();

    getAccessToken()
      .then(token => getMyAppointments(token, controller.signal))
      .then(items => {
        if (!controller.signal.aborted) {
          setState({ status: 'loaded', items });
        }
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) {
          return;
        }
        setState({
          status: 'error',
          code: error instanceof ApiError ? error.code : 'GENERIC',
        });
      });

    return () => controller.abort();
  }, [getAccessToken]);

  const formatDate = (iso: string): string =>
    new Intl.DateTimeFormat(locale, {
      dateStyle: 'medium',
      timeStyle: 'short',
    }).format(new Date(iso));

  return (
    <main className="container py-4">
      <h1>{t('schedule.title')}</h1>

      {state.status === 'loading' && (
        <p role="status">{t('schedule.loading')}</p>
      )}

      {state.status === 'error' && (
        <div className="alert alert-danger" role="alert">
          {t(`auth:errors.${state.code}`, {
            defaultValue: t('auth:errors.GENERIC'),
          })}
        </div>
      )}

      {state.status === 'loaded' &&
        (state.items.length === 0 ? (
          <p>{t('schedule.empty')}</p>
        ) : (
          <ul className="list-group" aria-label={t('schedule.title')}>
            {state.items.map(item => (
              <li key={item.appointmentId} className="list-group-item">
                <strong>
                  {(isFrench ? item.serviceNamesFr : item.serviceNamesEn).join(
                    ', '
                  )}
                </strong>
                <br />
                <time dateTime={item.startTime}>
                  {formatDate(item.startTime)}
                </time>
                {' · '}
                {t(`schedule.status.${item.status}`, {
                  defaultValue: item.status,
                })}
              </li>
            ))}
          </ul>
        ))}
    </main>
  );
}
