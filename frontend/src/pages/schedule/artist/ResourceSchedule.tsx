
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';

import ResourceCalendar from './ResourceCalendar';
import { getResourceSchedule } from './resourceScheduleApi';
import { getMockResourceSchedule } from './resourceScheduleMock';

import type {
  ResourceSchedule as ResourceScheduleData,
  ScheduleView,
} from './resourceScheduleTypes';

import {
  addDays,
  formatDate,
  scheduleRange,
  today,
  weekDays,
} from './resourceScheduleUtils';

import './ResourceSchedule.css';
import './ResourceCalendar.css';

type DataMode = 'mock' | 'live';

export default function ResourceSchedule() {
  const { i18n } = useTranslation();

  const [selectedDate, setSelectedDate] = useState(today);
  const [view, setView] = useState<ScheduleView>('day');
  const [mode, setMode] = useState<DataMode>('mock');

  const [resources, setResources] =
    useState<ResourceScheduleData[]>([]);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);

  const french = i18n.language.startsWith('fr');
  const locale = french ? 'fr-CA' : 'en-CA';

  const dates =
    view === 'week'
      ? weekDays(selectedDate)
      : [selectedDate];

  useEffect(() => {
    const controller = new AbortController();

    setLoading(true);
    setError(null);

    if (mode === 'mock') {
      setResources(
        getMockResourceSchedule(selectedDate, view),
      );
      setLoading(false);
      return () => controller.abort();
    }

    const range = scheduleRange(selectedDate, view);

    getResourceSchedule(
      range.start,
      range.end,
      controller.signal,
    )
      .then((data) => {
        if (!controller.signal.aborted) {
          setResources(data);
        }
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted) return;

        setResources([]);

        if (err instanceof Error && err.message === 'HTTP_401') {
          setError(
            french
              ? 'Authentification requise pour consulter les données.'
              : 'Authentication is required to view live data.',
          );
        } else if (
          err instanceof Error &&
          err.message === 'HTTP_403'
        ) {
          setError(
            french
              ? 'Vous n’avez pas accès à cet horaire.'
              : 'You do not have permission to view this schedule.',
          );
        } else {
          setError(
            err instanceof Error
              ? err.message
              : 'Failed to load schedule.',
          );
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      });

    return () => controller.abort();
  }, [selectedDate, view, mode, refreshKey, french]);

  function navigate(direction: -1 | 1) {
    setSelectedDate((date) =>
      addDays(date, direction * (view === 'week' ? 7 : 1)),
    );
  }

  function refresh() {
    setRefreshKey((previous) => previous + 1);
  }

  return (
    <main className="resource-schedule">
      <header className="resource-schedule-header">
        <div>
          <p className="resource-schedule-eyebrow">
            SalonK
          </p>

          <h1>
            {french
              ? 'Horaire des ressources'
              : 'Resource Schedule'}
          </h1>

          <p>
            {french
              ? 'Consultez les réservations des chaises et des lits.'
              : 'View chair and bed reservations.'}
          </p>
        </div>
      </header>

      <section
        className="resource-schedule-content"
        aria-label={
          french ? 'Contrôles du calendrier' : 'Calendar controls'
        }
      >
        <div className="resource-schedule-toolbar">
          <div className="resource-date-navigation">
            <button
              type="button"
              onClick={() => navigate(-1)}
              aria-label={
                french ? 'Période précédente' : 'Previous period'
              }
            >
              ←
            </button>

            <button
              type="button"
              onClick={() => setSelectedDate(today())}
            >
              {french ? "Aujourd'hui" : 'Today'}
            </button>

            <button
              type="button"
              onClick={() => navigate(1)}
              aria-label={
                french ? 'Période suivante' : 'Next period'
              }
            >
              →
            </button>

            <strong>
              {view === 'week'
                ? `${formatDate(dates[0], locale)} – ${formatDate(dates[6], locale)}`
                : formatDate(selectedDate, locale)}
            </strong>
          </div>

          <div className="resource-view-toggle">
            <button
              type="button"
              aria-pressed={view === 'day'}
              onClick={() => setView('day')}
            >
              {french ? 'Jour' : 'Day'}
            </button>

            <button
              type="button"
              aria-pressed={view === 'week'}
              onClick={() => setView('week')}
            >
              {french ? 'Semaine' : 'Week'}
            </button>
          </div>
        </div>

        <div className="resource-schedule-filters">
          <label>
            {french ? 'Date' : 'Date'}
            <input
              type="date"
              value={selectedDate}
              onChange={(event) => {
                if (event.target.value) {
                  setSelectedDate(event.target.value);
                }
              }}
            />
          </label>

          <label>
            {french ? 'Source de données' : 'Data source'}
            <select
              value={mode}
              onChange={(event) =>
                setMode(event.target.value as DataMode)
              }
            >
              <option value="mock">
                {french ? 'Données fictives' : 'Mock data'}
              </option>
              <option value="live">
                {french ? 'API réelle' : 'Live API'}
              </option>
            </select>
          </label>

          <button
            type="button"
            onClick={refresh}
            disabled={loading}
          >
            {french ? 'Actualiser' : 'Refresh'}
          </button>
        </div>

        {mode === 'mock' && (
          <p className="resource-schedule-preview">
            {french
              ? 'Mode aperçu : les données sont fictives.'
              : 'Preview mode: displaying sample data.'}
          </p>
        )}

        {loading && (
          <p role="status">
            {french ? 'Chargement...' : 'Loading schedule...'}
          </p>
        )}

        {error && (
          <div className="resource-schedule-error" role="alert">
            {error}
          </div>
        )}

        {!loading && !error && (
          <div className="resource-schedule-calendars">
            {dates.map((date) => (
              <ResourceCalendar
                key={date}
                date={date}
                resources={resources}
                locale={locale}
              />
            ))}
          </div>
        )}
      </section>
    </main>
  );
}
