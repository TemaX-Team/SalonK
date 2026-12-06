import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useAuth } from '@/auth/AuthContext';
import { ApiError, getMySchedule } from './clientApi';
import type {
  ArtistReservation,
  ClientAppointment,
  ClientScheduleResponse,
  ScheduleView,
} from './clientTypes';
import {
  addDays,
  salonDate,
  salonTime,
  salonToday,
  toScheduleDays,
} from './scheduleBlocks';
import './ClientAvailableSchedule.css';

type LoadState =
  | { status: 'loading' }
  | { status: 'loaded'; data: ClientScheduleResponse }
  | { status: 'error'; code: string };

/**
 * SLK-39: lets a client browse the salon schedule outside the booking process.
 * Read-only: there is nothing to book on this page.
 */
export default function ClientAvailableSchedule() {
  const { t, i18n } = useTranslation(['client', 'auth']);
  const { getAccessToken } = useAuth();

  const [view, setView] = useState<ScheduleView>('week');
  const [date, setDate] = useState<string>(() => salonToday());
  const [state, setState] = useState<LoadState>({ status: 'loading' });

  const isFrench = i18n.language.startsWith('fr');
  const locale = isFrench ? 'fr-CA' : 'en-CA';

  useEffect(() => {
    const controller = new AbortController();

    getAccessToken()
      .then(token => getMySchedule(date, view, token, controller.signal))
      .then(data => {
        if (!controller.signal.aborted) {
          setState({ status: 'loaded', data });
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
  }, [date, view, getAccessToken]);

  function changeDate(newDate: string) {
    setState({ status: 'loading' });
    setDate(newDate);
  }

  function changeView(newView: ScheduleView) {
    if (newView !== view) {
      setState({ status: 'loading' });
      setView(newView);
    }
  }

  const step = view === 'week' ? 7 : 1;

  const days = useMemo(
    () =>
      state.status === 'loaded' ? toScheduleDays(state.data.timeSlots) : [],
    [state]
  );

  function formatDay(day: string): string {
    const [year, month, dayOfMonth] = day.split('-').map(Number);
    return new Intl.DateTimeFormat(locale, {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      timeZone: 'UTC',
    }).format(new Date(Date.UTC(year, month - 1, dayOfMonth)));
  }

  function serviceNames(appointment: ClientAppointment | undefined): string {
    if (!appointment) {
      return '';
    }
    return (
      isFrench ? appointment.serviceNamesFr : appointment.serviceNamesEn
    ).join(', ');
  }

  function reservationsFor(day: string): ArtistReservation[] {
    return state.status === 'loaded'
      ? state.data.artistReservations.filter(
          reservation => salonDate(reservation.startTime) === day
        )
      : [];
  }

  function appointmentById(id: string | null): ClientAppointment | undefined {
    return state.status === 'loaded' && id
      ? state.data.myAppointments.find(a => a.appointmentId === id)
      : undefined;
  }

  return (
    <main className="client-schedule container py-4">
      <header className="mb-3">
        <h1>{t('browse.title')}</h1>
        <p className="text-muted">{t('browse.intro')}</p>
      </header>

      <div
        className="client-schedule-toolbar"
        role="toolbar"
        aria-label={t('browse.toolbar')}
      >
        <div className="btn-group" role="group" aria-label={t('browse.view')}>
          {(['day', 'week'] as const).map(option => (
            <button
              key={option}
              type="button"
              className={`btn ${
                view === option ? 'btn-dark' : 'btn-outline-dark'
              }`}
              aria-pressed={view === option}
              onClick={() => changeView(option)}
            >
              {t(`browse.views.${option}`)}
            </button>
          ))}
        </div>

        <div className="client-schedule-navigation">
          <button
            type="button"
            className="btn btn-outline-dark"
            onClick={() => changeDate(addDays(date, -step))}
            aria-label={t(`browse.previous.${view}`)}
          >
            ‹
          </button>
          <button
            type="button"
            className="btn btn-outline-dark"
            onClick={() => changeDate(salonToday())}
          >
            {t('browse.today')}
          </button>
          <button
            type="button"
            className="btn btn-outline-dark"
            onClick={() => changeDate(addDays(date, step))}
            aria-label={t(`browse.next.${view}`)}
          >
            ›
          </button>
          <label className="visually-hidden" htmlFor="client-schedule-date">
            {t('browse.date')}
          </label>
          <input
            id="client-schedule-date"
            type="date"
            className="form-control"
            value={date}
            onChange={event => {
              if (event.target.value) {
                changeDate(event.target.value);
              }
            }}
          />
        </div>
      </div>

      <ul className="client-schedule-legend" aria-label={t('browse.legend')}>
        {(['AVAILABLE', 'UNAVAILABLE', 'MINE', 'CLOSED'] as const).map(
          status => (
            <li key={status}>
              <span
                className={`client-slot-swatch slot-${status.toLowerCase()}`}
                aria-hidden="true"
              />
              {t(`browse.status.${status}`)}
            </li>
          )
        )}
      </ul>

      <div aria-live="polite">
        {state.status === 'loading' && (
          <p role="status">{t('browse.loading')}</p>
        )}

        {state.status === 'error' && (
          <div className="alert alert-danger" role="alert">
            {t(`auth:errors.${state.code}`, {
              defaultValue: t('auth:errors.GENERIC'),
            })}
          </div>
        )}
      </div>

      {state.status === 'loaded' &&
        days.map(day => {
          const isClosedAllDay = day.blocks.every(b => b.status === 'CLOSED');
          const openBlocks = day.blocks.filter(b => b.status !== 'CLOSED');
          const reservations = reservationsFor(day.date);
          const headingId = `day-${day.date}`;

          return (
            <section
              key={day.date}
              className="client-schedule-day"
              aria-labelledby={headingId}
            >
              <h2 id={headingId} className="h4">
                {formatDay(day.date)}
              </h2>

              {isClosedAllDay ? (
                <p className="client-schedule-closed">
                  {t('browse.closedAllDay')}
                </p>
              ) : (
                <table className="table client-schedule-table">
                  <caption>{t('browse.slotsCaption')}</caption>
                  <thead>
                    <tr>
                      <th scope="col">{t('browse.time')}</th>
                      <th scope="col">{t('browse.availability')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {openBlocks.map(block => (
                      <tr
                        key={block.start}
                        className={`slot-row slot-${block.status.toLowerCase()}`}
                      >
                        <td>
                          <time dateTime={block.start}>
                            {salonTime(block.start)}
                          </time>
                          {' – '}
                          <time dateTime={block.end}>
                            {salonTime(block.end)}
                          </time>
                        </td>
                        <td>
                          {t(`browse.status.${block.status}`)}
                          {block.status === 'MINE' && (
                            <span className="client-slot-detail">
                              {' · '}
                              {serviceNames(
                                appointmentById(block.appointmentId)
                              )}
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}

              {reservations.length > 0 && (
                <table className="table table-sm client-reservations-table">
                  <caption>{t('browse.reservationsCaption')}</caption>
                  <thead>
                    <tr>
                      <th scope="col">{t('browse.artist')}</th>
                      <th scope="col">{t('browse.resource')}</th>
                      <th scope="col">{t('browse.time')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {reservations.map(reservation => (
                      <tr key={reservation.reservationId}>
                        <td>{reservation.artistName}</td>
                        <td>
                          {t(`browse.resourceType.${reservation.resourceType}`)}{' '}
                          {reservation.resourceName}
                        </td>
                        <td>
                          <time dateTime={reservation.startTime}>
                            {salonTime(reservation.startTime)}
                          </time>
                          {' – '}
                          <time dateTime={reservation.endTime}>
                            {salonTime(reservation.endTime)}
                          </time>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </section>
          );
        })}
    </main>
  );
}
