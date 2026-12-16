import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ApiError } from '@/shared/api/apiClient';
import { Can } from '@/auth/Can';

import ResourceCalendar from '../components/ResourceCalendar';
import MakeReservationButton from '../components/MakeReservationButton';
import ReservationDetailsModal from '../modals/ReservationDetailsModal';

import { getResourceSchedule } from '../helpers/resourceScheduleApi';

import type {
    ResourceSchedule as ResourceScheduleData,
    ResourceType,
    ScheduleView,
} from '../helpers/resourceScheduleTypes';

import {
    addDays,
    formatDate,
    scheduleRange,
    today,
    weekDays,
} from '../helpers/resourceScheduleUtils';

import './ResourceSchedule.css';
import '../components/ResourceCalendar.css';

export default function ResourceSchedule() {
    const { t, i18n } = useTranslation('reservation');

    const locale = (i18n.resolvedLanguage ?? i18n.language ?? 'en')
        .startsWith('fr')
        ? 'fr-CA'
        : 'en-CA';

    const [selectedDate, setSelectedDate] = useState(today);
    const [view, setView] = useState<ScheduleView>('week');
    const [filter, setFilter] = useState<'all' | ResourceType>('all');
    const [resources, setResources] = useState<ResourceScheduleData[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [refreshKey, setRefreshKey] = useState(0);

    const [selectedReservationId, setSelectedReservationId] =
        useState<number | null>(null);

    const dates =
        view === 'week'
            ? weekDays(selectedDate)
            : [selectedDate];

    const visibleResources =
        filter === 'all'
            ? resources
            : resources.filter(r => r.resourceType === filter);

    useEffect(() => {
        const controller = new AbortController();
        const { start, end } = scheduleRange(selectedDate, view);

        setLoading(true);
        setError(null);

        getResourceSchedule(start, end, controller.signal)
            .then(data => {
                if (!controller.signal.aborted) {
                    setResources(data);
                }
            })
            .catch((cause: unknown) => {
                if (controller.signal.aborted) return;

                setResources([]);

                const status =
                    cause instanceof ApiError ? cause.status : null;

                switch (status) {
                    case 401:
                        setError('unauthenticated');
                        break;

                    case 403:
                        setError('forbidden');
                        break;

                    case 404:
                        setError('unavailable');
                        break;

                    default:
                        setError('loadFailed');
                        break;
                }
            })
            .finally(() => {
                if (!controller.signal.aborted) {
                    setLoading(false);
                }
            });

        return () => controller.abort();
    }, [selectedDate, view, refreshKey]);

    useEffect(() => {
        function handleReservationCreated() {
            setRefreshKey(key => key + 1);
        }

        window.addEventListener(
            'salonk:reservation-created',
            handleReservationCreated,
        );

        return () => {
            window.removeEventListener(
                'salonk:reservation-created',
                handleReservationCreated,
            );
        };
    }, []);

    const navigate = (direction: -1 | 1) => {
        setSelectedDate(date =>
            addDays(date, direction * (view === 'week' ? 7 : 1)),
        );
    };

    return (
        <main className="resource-schedule">
            <div className="resource-schedule-shell">

                <header className="resource-schedule-header">
                    <div>
                        <p className="resource-schedule-eyebrow">
                            {t('schedule.header.eyebrow')}
                        </p>

                        <h1>{t('schedule.header.title')}</h1>

                        <p>{t('schedule.header.description')}</p>
                    </div>

                    <span className="resource-schedule-page-label">
                        {t('schedule.title')}
                    </span>
                </header>

                <section
                    className="resource-schedule-content"
                    aria-label={t('schedule.title')}
                >
                    <div className="resource-schedule-toolbar">

                        <div className="resource-date-navigation">
                            <button
                                type="button"
                                onClick={() => setSelectedDate(today())}
                            >
                                {t('schedule.navigation.today')}
                            </button>

                            <button
                                type="button"
                                onClick={() => navigate(-1)}
                                aria-label={t('schedule.navigation.previous')}
                            >
                                ‹
                            </button>

                            <strong>
                                {view === 'week'
                                    ? t('schedule.navigation.dateRange', {
                                        start: formatDate(dates[0], locale),
                                        end: formatDate(dates[6], locale),
                                    })
                                    : formatDate(selectedDate, locale)}
                            </strong>

                            <button
                                type="button"
                                onClick={() => navigate(1)}
                                aria-label={t('schedule.navigation.next')}
                            >
                                ›
                            </button>
                        </div>

                        <div
                            className="resource-view-toggle"
                            role="group"
                            aria-label={t('schedule.view.label')}
                        >
                            <button
                                type="button"
                                aria-pressed={view === 'day'}
                                onClick={() => setView('day')}
                            >
                                {t('schedule.view.day')}
                            </button>

                            <button
                                type="button"
                                aria-pressed={view === 'week'}
                                onClick={() => setView('week')}
                            >
                                {t('schedule.view.week')}
                            </button>
                        </div>

                        <label className="resource-schedule-filter">
                            <span>{t('schedule.filter.label')}</span>

                            <select
                                value={filter}
                                onChange={event =>
                                    setFilter(
                                        event.target.value as 'all' | ResourceType,
                                    )
                                }
                            >
                                <option value="all">
                                    {t('schedule.filter.all')}
                                </option>

                                <option value="Chair">
                                    {t('schedule.filter.chairs')}
                                </option>

                                <option value="Bed">
                                    {t('schedule.filter.beds')}
                                </option>
                            </select>
                        </label>
                    </div>

                    <div className="resource-schedule-secondary">
                        <label>
                            {t('schedule.navigation.date')}

                            <input
                                type="date"
                                value={selectedDate}
                                onChange={event => {
                                    if (event.target.value) {
                                        setSelectedDate(event.target.value);
                                    }
                                }}
                            />
                        </label>

                        <button
                            type="button"
                            onClick={() => setRefreshKey(key => key + 1)}
                            disabled={loading}
                        >
                            {t('schedule.navigation.refresh')}
                        </button>

                        <span className="resource-schedule-live-indicator">
                            <span aria-hidden="true" />
                            {t('schedule.liveData')}
                        </span>
                    </div>

                    {error && (
                        <p
                            className="resource-schedule-error"
                            role="alert"
                        >
                            {t(`schedule.errors.${error}`)}
                        </p>
                    )}

                    {loading ? (
                        <p
                            className="resource-schedule-loading"
                            role="status"
                        >
                            {t('schedule.loading')}
                        </p>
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
                        aria-label={t('schedule.legend.label')}
                    >
                        <strong>
                            {t('schedule.legend.title')}
                        </strong>

                        <span>
                            <i className="legend-dot legend-dot--chair" />
                            {t('schedule.legend.chair')}
                        </span>

                        <span>
                            <i className="legend-dot legend-dot--bed" />
                            {t('schedule.legend.bed')}
                        </span>

                        <span>
                            <i className="legend-dot legend-dot--free" />
                            {t('schedule.legend.available')}
                        </span>

                        <small>
                            {t('schedule.legend.privacy')}
                        </small>
                    </div>
                </section>

                <footer className="resource-schedule-footer">
                    <div>
                        <strong>
                            {t('schedule.footer.title')}
                        </strong>

                        <p>
                            {t('schedule.footer.description')}
                        </p>
                    </div>

                    <Can permission="makeReservation">
                        <MakeReservationButton />
                    </Can>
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