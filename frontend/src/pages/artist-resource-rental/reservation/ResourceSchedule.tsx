import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ApiError } from '@/shared/api/apiClient';
import ResourceCalendar from './ResourceCalendar';
import { getResourceSchedule } from './resourceScheduleApi';
import type { ResourceSchedule as ResourceScheduleData, ResourceType, ScheduleView } from './resourceScheduleTypes';
import { addDays, formatDate, scheduleRange, today, weekDays } from './resourceScheduleUtils';
import './ResourceSchedule.css';
import './ResourceCalendar.css';
import ReservationDetailsModal from './ReservationDetailsModal';

export default function ResourceSchedule() {
  const { i18n } = useTranslation();
  const french = i18n.language.startsWith('fr');
  const locale = french ? 'fr-CA' : 'en-CA';

  const [selectedDate, setSelectedDate] = useState(today);
  const [view, setView] = useState<ScheduleView>('week');
  const [filter, setFilter] = useState<'all' | ResourceType>('all');
  const [resources, setResources] = useState<ResourceScheduleData[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);
  const [selectedReservationId, setSelectedReservationId] =
  useState<number | null>(null);

  const dates = view === 'week' ? weekDays(selectedDate) : [selectedDate];
  const visibleResources = filter === 'all' ? resources : resources.filter(r => r.resourceType === filter);

  useEffect(() => {
    const controller = new AbortController();
    const { start, end } = scheduleRange(selectedDate, view);
    setLoading(true);
    setError(null);

    getResourceSchedule(start, end, controller.signal)
      .then(data => {
        if (!controller.signal.aborted) setResources(data);
      })
      .catch((cause: unknown) => {
        if (controller.signal.aborted) return;
        setResources([]);
        const status = cause instanceof ApiError ? cause.status : null;
        if (status === 401) {
          setError(french ? 'Connectez-vous pour voir l’horaire.' : 'Sign in to view the schedule.');
        } else if (status === 403) {
          setError(french ? 'Accès refusé à cet horaire.' : 'You do not have access to this schedule.');
        } else if (status === 404) {
          setError(
            french
              ? "L’horaire des ressources est temporairement indisponible. Veuillez réessayer plus tard."
              : "The resource schedule is temporarily unavailable. Please try again later."
          );
        } else {
          setError(french ? 'Impossible de charger l’horaire.' : 'Could not load the schedule.');
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [selectedDate, view, refreshKey, french]);

  const navigate = (direction: -1 | 1) => {
    setSelectedDate(date => addDays(date, direction * (view === 'week' ? 7 : 1)));
  };

  return (
    <main className="resource-schedule">
      <div className="resource-schedule-shell">
        <header className="resource-schedule-header">
          <div>
            <p className="resource-schedule-eyebrow">SalonK · {french ? 'Espace artiste' : 'Artist workspace'}</p>
            <h1>{french ? 'Votre espace pour créer.' : 'Your space to create.'}</h1>
            <p>{french ? 'Consultez les disponibilités des chaises et des lits.' : 'Find a time, reserve your resource, and make room for your next client.'}</p>
          </div>
          <span className="resource-schedule-page-label">{french ? 'Horaire des ressources' : 'Resource schedule'}</span>
        </header>

        <section className="resource-schedule-content" aria-label={french ? 'Horaire des ressources' : 'Resource schedule'}>
          <div className="resource-schedule-toolbar">
            <div className="resource-date-navigation">
              <button type="button" onClick={() => setSelectedDate(today())}>{french ? "Aujourd’hui" : 'Today'}</button>
              <button type="button" onClick={() => navigate(-1)} aria-label={french ? 'Période précédente' : 'Previous period'}>‹</button>
              <strong>{view === 'week' ? `${formatDate(dates[0], locale)} – ${formatDate(dates[6], locale)}` : formatDate(selectedDate, locale)}</strong>
              <button type="button" onClick={() => navigate(1)} aria-label={french ? 'Période suivante' : 'Next period'}>›</button>
            </div>
            <div className="resource-view-toggle" role="group" aria-label={french ? 'Vue' : 'View'}>
              <button type="button" aria-pressed={view === 'day'} onClick={() => setView('day')}>{french ? 'Jour' : 'Day'}</button>
              <button type="button" aria-pressed={view === 'week'} onClick={() => setView('week')}>{french ? 'Semaine' : 'Week'}</button>
            </div>
            <label className="resource-schedule-filter">
              <span>{french ? 'Ressources' : 'Resources'}</span>
              <select value={filter} onChange={event => setFilter(event.target.value as 'all' | ResourceType)}>
                <option value="all">{french ? 'Toutes les ressources' : 'All resources'}</option>
                <option value="Chair">{french ? 'Chaises' : 'Chairs'}</option>
                <option value="Bed">{french ? 'Lits' : 'Beds'}</option>
              </select>
            </label>
          </div>

          <div className="resource-schedule-secondary">
            <label>{french ? 'Date' : 'Date'} <input type="date" value={selectedDate} onChange={event => { if (event.target.value) setSelectedDate(event.target.value); }} /></label>
            <button type="button" onClick={() => setRefreshKey(key => key + 1)} disabled={loading}>{french ? 'Actualiser' : 'Refresh'}</button>
            <span className="resource-schedule-live-indicator"><span aria-hidden="true" />{french ? 'Données de la base de données' : 'Live database data'}</span>
          </div>

          {error && <p className="resource-schedule-error" role="alert">{error}</p>}
          {loading ? (
            <p className="resource-schedule-loading" role="status">{french ? 'Chargement...' : 'Loading schedule...'}</p>
          ) : !error ? (
            <ResourceCalendar
              dates={dates}
              resources={visibleResources}
              view={view}
              locale={locale}
              onReservationClick={event => {
                setSelectedReservationId(event.referenceId);
              }}
            />
          ) : null}

          <div
            className="resource-schedule-legend"
            aria-label={french ? 'Légende' : 'Legend'}
          >
            <strong>
              {french ? 'Légende :' : 'Legend:'}
            </strong>
            <span><i className="legend-dot legend-dot--chair" />{french ? 'Chaise réservée' : 'Chair reserved'}</span>
            <span><i className="legend-dot legend-dot--bed" />{french ? 'Lit réservé' : 'Bed reserved'}</span>
            <span><i className="legend-dot legend-dot--free" />{french ? 'Disponible' : 'Available'}</span>
            <small>{french ? 'Les détails des autres artistes restent privés.' : 'Other artists’ details are private.'}</small>
          </div>
        </section>
        <footer className="resource-schedule-footer">
          <div><strong>{french ? 'Prêt pour votre prochain rendez-vous?' : 'Ready for your next appointment?'}</strong><p>{french ? 'Consultez les plages disponibles avant de réserver.' : 'Check available slots before making a reservation.'}</p></div>
        </footer>
      </div>

      {selectedReservationId !== null && (
          <ReservationDetailsModal
            reservationId={selectedReservationId}
            onClose={() => setSelectedReservationId(null)}
          />
        )}
    </main>
  );
}
