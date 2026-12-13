import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useAuth } from '@/auth/AuthContext';
import { ApiError, getMySchedule } from './clientApi';
import { Link } from 'react-router-dom';
import type { ClientScheduleResponse, ScheduleView } from './clientTypes';
import {
  addDays,
  salonToday,
  toScheduleDays,
  withPastUnavailable,
} from './scheduleBlocks';
import ClientTimetable from './ClientTimetable';
import './ClientAvailableSchedule.css';

type LoadState =
  | { status: 'loading' }
  | { status: 'loaded'; data: ClientScheduleResponse }
  | { status: 'error'; code: string };

/**
 * SLK-39: lets a client browse the salon schedule outside the booking process.
 * SLK-27: shown as a timetable; the client's own appointments link to their
 * list, and booking itself happens on /book.
 */
export default function ClientAvailableSchedule() {
  const { t } = useTranslation(['client', 'auth']);
  const { getAccessToken } = useAuth();

  const [view, setView] = useState<ScheduleView>('week');
  const [date, setDate] = useState<string>(() => salonToday());
  const [state, setState] = useState<LoadState>({ status: 'loading' });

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
      state.status === 'loaded'
        ? toScheduleDays(withPastUnavailable(state.data.timeSlots))
        : [],
    [state]
  );

  return (
    <main className="client-schedule container py-4">
      <header className="mb-3">
        <h1>{t('browse.title')}</h1>
        <p className="text-muted">{t('browse.intro')}</p>
        <Link to="/book" className="btn btn-dark">
          {t('browse.bookLink')}
        </Link>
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

      {state.status === 'loaded' && (
        <ClientTimetable
          days={days}
          myAppointments={state.data.myAppointments}
          today={salonToday()}
          onOpenDay={day => {
            setState({ status: 'loading' });
            setDate(day);
            setView('day');
          }}
        />
      )}
    </main>
  );
}
