
import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { getSchedule } from './scheduleApi';

import type {
  AppointmentSummary,
  ScheduleResponse,
  ScheduleView,
} from './scheduleTypes';

import './Schedule.css';

const TIME_ZONE = 'America/Toronto';

const START_MINUTE = 9 * 60;
const END_MINUTE = 18 * 60;
const TOTAL_MINUTES = END_MINUTE - START_MINUTE;

const STATUSES = [
  'Pending',
  'Confirmed',
  'Completed',
  'Cancelled',
  'NoShow',
];

interface BlockedRange {
  start: number;
  end: number;
  reason: string;
}

function localDate(value: Date): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(value);

  const part = (type: string) =>
    parts.find((p) => p.type === type)?.value;

  return `${part('year')}-${part('month')}-${part('day')}`;
}

function today(): string {
  return localDate(new Date());
}

function addDays(date: string, amount: number): string {
  const value = new Date(`${date}T12:00:00Z`);

  value.setUTCDate(value.getUTCDate() + amount);

  return value.toISOString().slice(0, 10);
}

function getMinutes(value: string): number {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: TIME_ZONE,
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(new Date(value));

  const hour = Number(
    parts.find((p) => p.type === 'hour')?.value,
  );

  const minute = Number(
    parts.find((p) => p.type === 'minute')?.value,
  );

  return hour * 60 + minute;
}

function position(start: number, end: number) {
  const visibleStart = Math.max(start, START_MINUTE);
  const visibleEnd = Math.min(end, END_MINUTE);

  return {
    top: `${
      ((visibleStart - START_MINUTE) / TOTAL_MINUTES) * 100
    }%`,
    height: `${
      (Math.max(0, visibleEnd - visibleStart) /
        TOTAL_MINUTES) *
      100
    }%`,
  };
}

export default function OwnerSchedule() {
  const { t, i18n, ready } = useTranslation('schedule');
  const [params, setParams] = useSearchParams();

  const requestedDate = params.get('date') ?? '';

  const selectedDate =
    /^\d{4}-\d{2}-\d{2}$/.test(requestedDate) &&
    !Number.isNaN(Date.parse(requestedDate)) &&
    requestedDate >= '1900-01-01' &&
    requestedDate <= '9998-12-31'
      ? requestedDate
      : today();

  const view: ScheduleView =
    params.get('view') === 'week' ? 'week' : 'day';

  const [data, setData] =
    useState<ScheduleResponse | null>(null);

  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('active');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [refreshKey, setRefreshKey] = useState(0);

  const locale = i18n.language.startsWith('fr')
    ? 'fr-CA'
    : 'en-CA';

  function updateSelection(
    date: string,
    nextView: ScheduleView,
  ) {
    if (
      date < '1900-01-01' ||
      date > '9998-12-31'
    ) {
      return;
    }

    setParams({
      date,
      view: nextView,
    });
  }

  useEffect(() => {
    const controller = new AbortController();

    setLoading(true);
    setError('');

    getSchedule(selectedDate, view, controller.signal)
      .then((result) => {
        if (!controller.signal.aborted) {
          setData(result);
        }
      })
      .catch((err: unknown) => {
        if (!controller.signal.aborted) {
          setData(null);

          setError(
            err instanceof Error
              ? err.message
              : 'UNKNOWN_ERROR',
          );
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
    const refresh = () =>
      setRefreshKey((previous) => previous + 1);

    window.addEventListener('focus', refresh);

    return () =>
      window.removeEventListener('focus', refresh);
  }, []);

  const appointments = (data?.appointments ?? []).filter(
    (appointment) => {
      const query = search.trim().toLowerCase();

      const matchesSearch =
        appointment.clientName.toLowerCase().includes(query) ||
        appointment.clientEmail.toLowerCase().includes(query);

      const matchesStatus =
        status === 'all' ||
        (status === 'active' &&
          ['Pending', 'Confirmed'].includes(
            appointment.status,
          )) ||
        appointment.status === status;

      return matchesSearch && matchesStatus;
    },
  );

  function formatDate(date: string): string {
    return new Intl.DateTimeFormat(locale, {
      weekday: 'long',
      month: 'long',
      day: 'numeric',
      year: 'numeric',
      timeZone: 'UTC',
    }).format(new Date(`${date}T12:00:00Z`));
  }

  function formatTime(value: string): string {
    return new Intl.DateTimeFormat(locale, {
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
      timeZone: TIME_ZONE,
    }).format(new Date(value));
  }

  function formatMinutes(minutes: number): string {
    const hour = Math.floor(minutes / 60);
    const minute = minutes % 60;

    return (
      `${String(hour).padStart(2, '0')}:` +
      String(minute).padStart(2, '0')
    );
  }

  function serviceNames(
    appointment: AppointmentSummary,
  ): string {
    const names =
      locale === 'fr-CA'
        ? appointment.serviceNamesFr
        : appointment.serviceNamesEn;

    return (
      names?.length
        ? names
        : appointment.serviceNames
    ).join(', ');
  }

  function detailsUrl(id: string): string {
    return (
      `/owner/schedule/appointments/${id}` +
      `?date=${selectedDate}&view=${view}`
    );
  }

  function getBlockedRanges(
    date: string,
  ): BlockedRange[] {
    if (!data) return [];

    const slots = data.timeSlots
      .filter(
        (slot) =>
          localDate(new Date(slot.startTime)) === date &&
          !slot.isAvailable &&
          ['CLOSED', 'BLOCKED'].includes(
            slot.unavailabilityReason ?? '',
          ),
      )
      .sort(
        (a, b) =>
          Date.parse(a.startTime) -
          Date.parse(b.startTime),
      );

    const ranges: BlockedRange[] = [];

    slots.forEach((slot) => {
      const start = Math.max(
        getMinutes(slot.startTime),
        START_MINUTE,
      );

      const slotEnd =
        localDate(new Date(slot.endTime)) > date
          ? 1440
          : getMinutes(slot.endTime);

      const end = Math.min(slotEnd, END_MINUTE);

      if (end <= start) return;

      const reason =
        slot.unavailabilityReason ?? 'CLOSED';

      const previous = ranges[ranges.length - 1];

      if (
        previous &&
        previous.end === start &&
        previous.reason === reason
      ) {
        previous.end = end;
      } else {
        ranges.push({
          start,
          end,
          reason,
        });
      }
    });

    return ranges;
  }

  function renderDaily() {
    const blockedRanges = getBlockedRanges(selectedDate);

    return (
      <>
        {blockedRanges.map((range) => (
          <div
            key={`${range.start}-${range.reason}`}
            className={
              'schedule-closure-notice slot-' +
              range.reason.toLowerCase()
            }
            role="status"
          >
            <strong>{t(`slots.${range.reason}`)}</strong>

            {range.start === START_MINUTE &&
            range.end === END_MINUTE ? null : (
              <span>
                {formatMinutes(range.start)}
                {' – '}
                {formatMinutes(range.end)}
              </span>
            )}
          </div>
        ))}

        <section aria-labelledby="daily-title">
          <h2 id="daily-title">
            {t('appointments')}
          </h2>

          {appointments.length === 0 ? (
            <p
              className="schedule-empty"
              role="status"
            >
              {t('empty')}
            </p>
          ) : (
            <div className="schedule-table-wrapper">
              <table className="schedule-table">
                <thead>
                <tr>
                  <th scope="col">{t('time')}</th>
                  <th scope="col">{t('client')}</th>
                  <th scope="col">{t('services')}</th>
                  <th scope="col">{t('status')}</th>
                  <th scope="col">{t('details')}</th>
                </tr>
                </thead>

                <tbody>
                {appointments.map((appointment) => (
                  <tr key={appointment.appointmentId}>
                    <td>
                      {formatTime(appointment.startTime)}
                      {' – '}
                      {formatTime(appointment.endTime)}
                    </td>

                    <td>
                      <strong>
                        {appointment.clientName}
                      </strong>

                      <small>
                        {appointment.clientEmail}
                      </small>
                    </td>

                    <td>
                      {serviceNames(appointment)}
                    </td>

                    <td>
                        <span
                          className={
                            'schedule-status status-' +
                            appointment.status.toLowerCase()
                          }
                        >
                          {t(
                            `statuses.${appointment.status}`,
                          )}
                        </span>
                    </td>

                    <td>
                      <Link
                        to={detailsUrl(
                          appointment.appointmentId,
                        )}
                        aria-label={
                          `${t('details')}: ` +
                          appointment.clientName
                        }
                      >
                        {t('viewDetails')}
                      </Link>
                    </td>
                  </tr>
                ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </>
    );
  }

  function renderWeekly() {
    if (!data) return null;

    const days = Array.from(
      { length: 7 },
      (_, index) => addDays(data.startDate, index),
    );

    const hours = Array.from(
      { length: 10 },
      (_, index) => index + 9,
    );

    return (
      <section aria-labelledby="weekly-title">
        <h2 id="weekly-title">
          {t('weeklyCalendar')}
        </h2>

        {appointments.length === 0 && (
          <p
            className="schedule-empty"
            role="status"
          >
            {t('empty')}
          </p>
        )}

        <div className="calendar-scroll">
          <div className="calendar-grid">
            <div className="calendar-hours">
              <div className="calendar-heading-spacer" />

              <div className="calendar-hour-track">
                {hours.map((hour) => (
                  <span
                    key={hour}
                    className="calendar-hour-label"
                    style={{
                      top: `${
                        ((hour - 9) / 9) * 100
                      }%`,
                    }}
                  >
                    {String(hour).padStart(2, '0')}:00
                  </span>
                ))}
              </div>
            </div>

            {days.map((date) => {
              const blockedRanges =
                getBlockedRanges(date);

              const dailyAppointments =
                appointments.filter(
                  (appointment) =>
                    localDate(
                      new Date(appointment.startTime),
                    ) <= date &&
                    localDate(
                      new Date(
                        Date.parse(appointment.endTime) - 1,
                      ),
                    ) >= date,
                );

              const visibleAppointments =
                dailyAppointments
                  .map((appointment) => {
                    const start =
                      localDate(
                        new Date(appointment.startTime),
                      ) < date
                        ? 0
                        : getMinutes(
                          appointment.startTime,
                        );

                    const end =
                      localDate(
                        new Date(appointment.endTime),
                      ) > date
                        ? 1440
                        : getMinutes(
                          appointment.endTime,
                        );

                    return {
                      appointment,
                      start: Math.max(
                        start,
                        START_MINUTE,
                      ),
                      end: Math.min(end, END_MINUTE),
                    };
                  })
                  .filter((event) => event.end > event.start)
                  .sort(
                    (a, b) =>
                      a.start - b.start || a.end - b.end,
                  );

              // Assign overlapping appointments to separate lanes.
              const laneEnds: number[] = [];

              const positionedAppointments =
                visibleAppointments.map((event) => {
                  let lane = laneEnds.findIndex(
                    (end) => end <= event.start,
                  );

                  if (lane === -1) {
                    lane = laneEnds.length;
                    laneEnds.push(event.end);
                  } else {
                    laneEnds[lane] = event.end;
                  }

                  return {
                    ...event,
                    lane,
                  };
                });

              const laneCount = Math.max(
                1,
                laneEnds.length,
              );

              return (
                <section
                  key={date}
                  className={
                    'calendar-day' + (date === today() ? ' calendar-today' : '')
                  }
                  aria-label={formatDate(date)}
                >
                  <button
                    type="button"
                    className="calendar-day-heading"
                    onClick={() => updateSelection(date, 'day')}
                  >
                    {new Intl.DateTimeFormat(locale, {
                      weekday: 'short',
                      month: 'short',
                      day: 'numeric',
                      timeZone: 'UTC',
                    }).format(new Date(`${date}T12:00:00Z`))}
                  </button>

                  <div className="calendar-day-track">
                    {hours.slice(0, -1).map(hour => (
                      <div
                        key={hour}
                        className="calendar-grid-line"
                        style={{
                          top: `${((hour - 9) / 9) * 100}%`,
                        }}
                        aria-hidden="true"
                      />
                    ))}

                    {blockedRanges.map(range => (
                      <div
                        key={`${range.start}-${range.reason}`}
                        className={
                          'calendar-unavailable slot-' +
                          range.reason.toLowerCase()
                        }
                        style={position(range.start, range.end)}
                        aria-label={
                          `${t(`slots.${range.reason}`)} ` +
                          `${formatMinutes(range.start)} – ` +
                          formatMinutes(range.end)
                        }
                      >
                        <span>{t(`slots.${range.reason}`)}</span>
                      </div>
                    ))}

                    {positionedAppointments.map(
                      ({ appointment, start, end, lane }) => (
                        <Link
                          key={appointment.appointmentId}
                          to={detailsUrl(appointment.appointmentId)}
                          className={
                            'calendar-event status-' +
                            appointment.status.toLowerCase() +
                            (end - start <= 15
                              ? ' calendar-event-tiny'
                              : end - start < 45
                                ? ' calendar-event-compact'
                                : end - start < 60
                                  ? ' calendar-event-medium'
                                  : ' calendar-event-full')
                          }
                          style={{
                            ...position(start, end),
                            left: `calc(${(lane / laneCount) * 100}% + 3px)`,
                            width: `calc(${100 / laneCount}% - 6px)`,
                          }}
                          aria-label={
                            `${appointment.clientName}, ` +
                            `${formatTime(appointment.startTime)} – ` +
                            `${formatTime(appointment.endTime)}, ` +
                            `${serviceNames(appointment)}, ` +
                            t(`statuses.${appointment.status}`)
                          }
                          title={
                            `${appointment.clientName}\n` +
                            `${formatTime(appointment.startTime)} – ` +
                            `${formatTime(appointment.endTime)}\n` +
                            `${serviceNames(appointment)}\n` +
                            t(`statuses.${appointment.status}`)
                          }
                        >
                          <span className="calendar-event-time">
                            {formatTime(appointment.startTime)}
                            {' – '}
                            {formatTime(appointment.endTime)}
                          </span>

                          <strong>{appointment.clientName}</strong>

                          <span className="calendar-event-service">
                            {serviceNames(appointment)}
                          </span>

                          <span className="calendar-event-status">
                            {t(`statuses.${appointment.status}`)}
                          </span>
                        </Link>
                      )
                    )}
                  </div>
                </section>
              );
            })}
          </div>
        </div>
      </section>
    );
  }

  if (!ready) {
    return <main aria-busy="true" />;
  }

  return (
    <main className="owner-schedule">
      <header className="schedule-header">
        <div>
          <p className="schedule-eyebrow">
            {t('ownerWorkspace')}
          </p>

          <h1>{t('title')}</h1>

          <p>{t('subtitle')}</p>
        </div>

        <button
          type="button"
          className="schedule-secondary-button"
          onClick={() =>
            setRefreshKey(
              (previous) => previous + 1,
            )
          }
        >
          {t('refresh')}
        </button>
      </header>

      <div className="schedule-content">
        <div className="schedule-toolbar">
          <div
            className="schedule-view-toggle"
            role="group"
            aria-label={t('calendarView')}
          >
            <button
              type="button"
              aria-pressed={view === 'day'}
              onClick={() =>
                updateSelection(selectedDate, 'day')
              }
            >
              {t('day')}
            </button>

            <button
              type="button"
              aria-pressed={view === 'week'}
              onClick={() =>
                updateSelection(selectedDate, 'week')
              }
            >
              {t('week')}
            </button>
          </div>

          <div className="schedule-date-navigation">
            <button
              type="button"
              aria-label={t('previous')}
              onClick={() =>
                updateSelection(
                  addDays(
                    selectedDate,
                    view === 'day' ? -1 : -7,
                  ),
                  view,
                )
              }
            >
              ‹
            </button>

            <input
              type="date"
              aria-label={t('selectDate')}
              value={selectedDate}
              min="1900-01-01"
              max="9998-12-31"
              onChange={(event) => {
                if (event.target.value) {
                  updateSelection(
                    event.target.value,
                    view,
                  );
                }
              }}
            />

            <button
              type="button"
              aria-label={t('next')}
              onClick={() =>
                updateSelection(
                  addDays(
                    selectedDate,
                    view === 'day' ? 1 : 7,
                  ),
                  view,
                )
              }
            >
              ›
            </button>

            <button
              type="button"
              onClick={() =>
                updateSelection(today(), view)
              }
            >
              {t('today')}
            </button>
          </div>
        </div>

        <div className="schedule-filters">
          <label>
            {t('search')}

            <input
              type="search"
              value={search}
              placeholder={t('searchPlaceholder')}
              onChange={(event) =>
                setSearch(event.target.value)
              }
            />
          </label>

          <label>
            {t('status')}

            <select
              value={status}
              onChange={(event) =>
                setStatus(event.target.value)
              }
            >
              <option value="active">
                {t('active')}
              </option>

              <option value="all">
                {t('allStatuses')}
              </option>

              {STATUSES.map((value) => (
                <option key={value} value={value}>
                  {t(`statuses.${value}`)}
                </option>
              ))}
            </select>
          </label>
        </div>

        <p className="schedule-selected-date">
          {view === 'week' && data && !loading
            ? `${formatDate(data.startDate)} – ${
              formatDate(data.endDate)
            }`
            : formatDate(selectedDate)}
        </p>

        {view === 'week' && (
          <div className="schedule-legend">
            <span className="slot-available">
              {t('slots.AVAILABLE')}
            </span>

            <span className="status-confirmed">
              {t('statuses.Confirmed')}
            </span>

            <span className="status-pending">
              {t('statuses.Pending')}
            </span>

            <span className="slot-closed">
              {t('slots.CLOSED')}
            </span>

            <span className="slot-blocked">
              {t('slots.BLOCKED')}
            </span>
          </div>
        )}

        <div aria-busy={loading}>
          {loading ? (
            <p role="status">
              {t('loading')}
            </p>
          ) : error ? (
            <div
              role="alert"
              className="schedule-error"
            >
              <p>
                {error === 'HTTP_401' ||
                error === 'HTTP_403'
                  ? t('unauthorized')
                  : t('error')}
              </p>

              <button
                type="button"
                onClick={() =>
                  setRefreshKey(
                    (previous) => previous + 1,
                  )
                }
              >
                {t('retry')}
              </button>
            </div>
          ) : view === 'day' ? (
            renderDaily()
          ) : (
            renderWeekly()
          )}
        </div>
      </div>
    </main>
  );
}
