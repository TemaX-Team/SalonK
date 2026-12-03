import { useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { getAppointmentDetails } from './scheduleApi';

import type { AppointmentDetails as AppointmentDetailsData } from './scheduleTypes';

import './Schedule.css';

export default function AppointmentDetails() {
  const { t, i18n, ready } = useTranslation('schedule');
  const { appointmentId } = useParams();
  const [params] = useSearchParams();

  const [appointment, setAppointment] = useState<AppointmentDetailsData | null>(
    null
  );

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const locale = i18n.language.startsWith('fr') ? 'fr-CA' : 'en-CA';

  useEffect(() => {
    if (!appointmentId) {
      setError('HTTP_404');
      setLoading(false);
      return;
    }

    const controller = new AbortController();

    setLoading(true);
    setError('');

    getAppointmentDetails(appointmentId, controller.signal)
      .then(result => {
        if (!controller.signal.aborted) {
          setAppointment(result);
        }
      })
      .catch((err: unknown) => {
        if (!controller.signal.aborted) {
          setError(err instanceof Error ? err.message : 'UNKNOWN_ERROR');
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      });

    return () => controller.abort();
  }, [appointmentId]);

  function formatDateTime(value: string): string {
    return new Intl.DateTimeFormat(locale, {
      dateStyle: 'long',
      timeStyle: 'short',
      timeZone: 'America/Toronto',
    }).format(new Date(value));
  }

  function formatPrice(value: number): string {
    return new Intl.NumberFormat(locale, {
      style: 'currency',
      currency: 'CAD',
    }).format(value);
  }

  const backUrl = `/owner/schedule?${params.toString()}`;

  const names =
    locale === 'fr-CA'
      ? appointment?.serviceNamesFr
      : appointment?.serviceNamesEn;

  if (!ready) {
    return <main aria-busy="true" />;
  }

  return (
    <main className="owner-schedule">
      <Link className="schedule-back-link" to={backUrl}>
        ← {t('backToSchedule')}
      </Link>

      <header className="schedule-header">
        <div>
          <p className="schedule-eyebrow">{t('ownerWorkspace')}</p>

          <h1>{t('appointmentDetails')}</h1>
        </div>
      </header>

      <div className="schedule-content" aria-busy={loading}>
        {loading ? (
          <p role="status">{t('loading')}</p>
        ) : error ? (
          <p role="alert" className="schedule-error">
            {error === 'HTTP_404'
              ? t('notFound')
              : error === 'HTTP_401' || error === 'HTTP_403'
                ? t('unauthorized')
                : t('error')}
          </p>
        ) : (
          appointment && (
            <div className="appointment-details-grid">
              <section className="appointment-detail-card">
                <h2>{t('clientInformation')}</h2>

                <dl>
                  <dt>{t('client')}</dt>
                  <dd>{appointment.clientName}</dd>

                  <dt>{t('email')}</dt>
                  <dd>{appointment.clientEmail || t('notProvided')}</dd>

                  <dt>{t('phone')}</dt>
                  <dd>{appointment.clientPhoneNumber || t('notProvided')}</dd>
                </dl>
              </section>

              <section className="appointment-detail-card">
                <h2>{t('bookingInformation')}</h2>

                <dl>
                  <dt>{t('startTime')}</dt>
                  <dd>{formatDateTime(appointment.startTime)}</dd>

                  <dt>{t('endTime')}</dt>
                  <dd>{formatDateTime(appointment.endTime)}</dd>

                  <dt>{t('duration')}</dt>
                  <dd>
                    {appointment.durationMinutes} {t('minutes')}
                  </dd>

                  <dt>{t('status')}</dt>
                  <dd>
                    <span
                      className={
                        'schedule-status status-' +
                        appointment.status.toLowerCase()
                      }
                    >
                      {t(`statuses.${appointment.status}`)}
                    </span>
                  </dd>
                </dl>
              </section>

              <section className="appointment-detail-card">
                <h2>{t('services')}</h2>

                <ul>
                  {(names?.length ? names : appointment.serviceNamesEn).map(
                    (name, index) => (
                      <li key={`${name}-${index}`}>{name}</li>
                    )
                  )}
                </ul>

                <dl>
                  <dt>{t('totalPrice')}</dt>
                  <dd>
                    {appointment.totalPrice != null
                      ? formatPrice(appointment.totalPrice)
                      : t('notProvided')}
                  </dd>
                </dl>
              </section>

              <section className="appointment-detail-card">
                <h2>{t('notes')}</h2>

                <p className="appointment-notes">
                  {appointment.notes || t('noNotes')}
                </p>
              </section>
            </div>
          )
        )}
      </div>
    </main>
  );
}
