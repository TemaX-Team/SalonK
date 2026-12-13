import type { CSSProperties } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import type { ClientAppointment, ClientTimeSlot } from './clientTypes';
import {
  availableStarts,
  salonMinutes,
  salonTime,
  TIMETABLE_END_MINUTE,
  TIMETABLE_START_MINUTE,
  type ScheduleBlock,
  type ScheduleDay,
} from './scheduleBlocks';
import './ClientTimetable.css';

const TOTAL_MINUTES = TIMETABLE_END_MINUTE - TIMETABLE_START_MINUTE;
const HOURS = Array.from(
  { length: TOTAL_MINUTES / 60 + 1 },
  (_, index) => TIMETABLE_START_MINUTE / 60 + index,
);

/** Height of one 15-minute row, in pixels (80px per hour). */
const ROW_PX = 20;

/**
 * Booking mode (SLK-27): each free 15-minute start is a row with its time;
 * the chosen appointment becomes one block over all the rows it takes.
 */
export interface TimetableBooking {
  slots: ClientTimeSlot[];
  durationMinutes: number;
  selectedStart: string | null;
  onSelect: (startTime: string) => void;
  /** Shown on the card, e.g. the chosen services and total. */
  summary?: string;
  /**
   * Start times the backend accepts for these services (it also checks the
   * chairs and beds). Until it answers, only the schedule is used.
   */
  bookableStarts?: ReadonlySet<string>;
}

interface ClientTimetableProps {
  days: ScheduleDay[];
  myAppointments: ClientAppointment[];
  today: string;
  /** Opens one day (the day headings become buttons). */
  onOpenDay?: (date: string) => void;
  booking?: TimetableBooking;
  /** SLK-27: the owner books for a client; their appointments are "the client's". */
  forOwner?: boolean;
}

function clip(startIso: string, endIso: string, date: string) {
  const start =
    startIso.slice(0, 10) < date ? 0 : salonMinutes(startIso);
  const end = endIso.slice(0, 10) > date ? 24 * 60 : salonMinutes(endIso);

  return {
    start: Math.max(start, TIMETABLE_START_MINUTE),
    end: Math.min(end, TIMETABLE_END_MINUTE),
  };
}

function position(start: number, end: number) {
  return {
    top: `${((start - TIMETABLE_START_MINUTE) / TOTAL_MINUTES) * 100}%`,
    height: `${((end - start) / TOTAL_MINUTES) * 100}%`,
  };
}

function hhmm(minutes: number): string {
  return (
    `${String(Math.floor(minutes / 60)).padStart(2, '0')}:` +
    String(minutes % 60).padStart(2, '0')
  );
}

/**
 * SLK-27: the salon schedule as a timetable (hours down the side, one column
 * per day), in the same style as the owner's weekly calendar. Used to browse
 * the schedule (SLK-39 page) and to pick a time when booking.
 */
export default function ClientTimetable({
  days,
  myAppointments,
  today,
  onOpenDay,
  booking,
  forOwner = false,
}: ClientTimetableProps) {
  const { t, i18n } = useTranslation('client');
  const isFrench = i18n.language.startsWith('fr');
  const locale = isFrench ? 'fr-CA' : 'en-CA';

  function dayName(date: string, style: 'long' | 'short'): string {
    const [year, month, day] = date.split('-').map(Number);
    return new Intl.DateTimeFormat(locale, {
      weekday: style,
      day: 'numeric',
      month: style,
      timeZone: 'UTC',
    }).format(new Date(Date.UTC(year, month - 1, day)));
  }

  function serviceNames(appointmentId: string | null): string {
    const appointment = myAppointments.find(
      a => a.appointmentId === appointmentId,
    );
    if (!appointment) {
      return '';
    }
    return (
      isFrench ? appointment.serviceNamesFr : appointment.serviceNamesEn
    ).join(', ');
  }

  function renderBlock(block: ScheduleBlock, date: string, flow = false) {
    const { start, end } = clip(block.start, block.end, date);
    if (end <= start) {
      return null;
    }

    const time = `${hhmm(start)} – ${hhmm(end)}`;
    const status =
      forOwner && block.status === 'MINE'
        ? t('timetable.clientAppointment')
        : t(`browse.status.${block.status}`);
    const size =
      (end - start <= 15 ? ' tt-tiny' : end - start < 45 ? ' tt-compact' : '') +
      (flow ? ' tt-flow' : '');
    const place = flow
      ? { height: `${((end - start) / 15) * ROW_PX}px` }
      : position(start, end);

    if (block.status === 'MINE' && !forOwner) {
      const services = serviceNames(block.appointmentId);
      return (
        <li
          key={block.start}
          className={`tt-block tt-mine${size}`}
          style={place}
        >
          <Link
            to="/client/schedule"
            title={`${status}\n${time}\n${services}`}
          >
            <span className="tt-time">{time}</span>
            <strong>{status}</strong>
            {services && <span className="tt-detail">{services}</span>}
          </Link>
        </li>
      );
    }

    return (
      <li
        key={block.start}
        className={`tt-block tt-${block.status.toLowerCase()}${size}`}
        style={place}
      >
        <span className="tt-time">{time}</span>
        <span className="tt-label">{status}</span>
        {block.status === 'MINE' && serviceNames(block.appointmentId) && (
          <span className="tt-detail">{serviceNames(block.appointmentId)}</span>
        )}
      </li>
    );
  }

  /**
   * Booking mode: the day is drawn top to bottom (not on a fixed grid), so
   * the card for the chosen time can push the later rows down. Each row
   * still shows its own time, which is why there is no hours column.
   */
  function renderBookingDay(day: ScheduleDay, booking: TimetableBooking) {
    const starts = new Set(
      availableStarts(day, booking.durationMinutes, booking.slots).filter(
        startTime => !booking.bookableStarts || booking.bookableStarts.has(startTime),
      ),
    );
    const slotAt = new Map<number, string>();
    for (const slot of booking.slots) {
      if (slot.startTime.slice(0, 10) === day.date) {
        slotAt.set(salonMinutes(slot.startTime), slot.startTime);
      }
    }

    const chosen = booking.selectedStart;
    const rowsTaken = Math.ceil(booking.durationMinutes / 15);
    const pickLabel = (startTime: string) =>
      t('timetable.pick', {
        day: dayName(day.date, 'long'),
        time: salonTime(startTime),
      });

    const items = [];

    for (const block of day.blocks) {
      if (block.status !== 'AVAILABLE') {
        items.push(renderBlock(block, day.date, true));
        continue;
      }

      const { start, end } = clip(block.start, block.end, day.date);

      for (let minute = start; minute < end; minute += 15) {
        const startTime = slotAt.get(minute);
        const major = minute % 30 === 0 ? ' tt-row-major' : '';

        if (startTime && startTime === chosen) {
          // The chosen appointment takes all the rows it covers, like the
          // client's other appointments do.
          const endMinute = Math.min(
            minute + booking.durationMinutes,
            TIMETABLE_END_MINUTE,
          );
          const earlier = slotAt.get(minute - 15);
          const later = slotAt.get(minute + 15);

          items.push(
            <li
              key="choice"
              className="tt-choice-block"
              style={{ minHeight: `${rowsTaken * ROW_PX}px` }}
            >
              <button
                type="button"
                className="tt-choice-main"
                aria-pressed={true}
                aria-label={pickLabel(startTime)}
              >
                <strong>{t('timetable.selected')}</strong>
                <span className="tt-choice-time">
                  {hhmm(minute)} – {hhmm(endMinute)}
                </span>
                {booking.summary && (
                  <span className="tt-choice-summary">{booking.summary}</span>
                )}
              </button>
              <span className="tt-choice-shift">
                {earlier && starts.has(earlier) && (
                  <button
                    type="button"
                    aria-label={t('timetable.earlier')}
                    title={t('timetable.earlier')}
                    onClick={() => booking.onSelect(earlier)}
                  >
                    ↑ 15 min
                  </button>
                )}
                {later && starts.has(later) && (
                  <button
                    type="button"
                    aria-label={t('timetable.later')}
                    title={t('timetable.later')}
                    onClick={() => booking.onSelect(later)}
                  >
                    ↓ 15 min
                  </button>
                )}
              </span>
            </li>,
          );

          minute += (rowsTaken - 1) * 15;
          continue;
        }

        if (!startTime || !starts.has(startTime)) {
          // Free, but the chosen services would not fit before the next
          // appointment or closing time.
          items.push(
            <li
              key={`row-${minute}`}
              className={`tt-row tt-row-short${major}`}
              aria-hidden="true"
            >
              <span>{hhmm(minute)}</span>
            </li>,
          );
          continue;
        }

        items.push(
          <li key={`row-${minute}`} className={`tt-row${major}`}>
            <button
              type="button"
              aria-pressed={false}
              aria-label={pickLabel(startTime)}
              onClick={() => booking.onSelect(startTime)}
            >
              {salonTime(startTime)}
            </button>
          </li>,
        );
      }
    }

    return items;
  }

  return (
    <div className="client-timetable">
      <div
        className="tt-grid"
        style={{ '--tt-days': days.length } as CSSProperties}
        data-days={days.length}
        data-mode={booking ? 'booking' : 'browse'}
      >
        {!booking && (
        <div className="tt-hours" aria-hidden="true">
          <div className="tt-heading-spacer" />
          <div className="tt-track">
            {HOURS.map(hour => (
              <span
                key={hour}
                className="tt-hour-label"
                style={{
                  top: `${((hour * 60 - TIMETABLE_START_MINUTE) / TOTAL_MINUTES) * 100}%`,
                }}
              >
                {String(hour).padStart(2, '0')}:00
              </span>
            ))}
          </div>
        </div>
        )}

        {days.map(day => {
          const headingId = `tt-day-${day.date}`;
          const isClosed = day.blocks.every(b => b.status === 'CLOSED');

          return (
            <section
              key={day.date}
              className={'tt-day' + (day.date === today ? ' tt-today' : '')}
              aria-labelledby={headingId}
            >
              <h2 id={headingId} className="tt-day-heading">
                {onOpenDay ? (
                  <button
                    type="button"
                    onClick={() => onOpenDay(day.date)}
                    aria-label={dayName(day.date, 'long')}
                  >
                    {dayName(day.date, 'short')}
                  </button>
                ) : (
                  <>
                    <span aria-hidden="true">{dayName(day.date, 'short')}</span>
                    <span className="visually-hidden">{dayName(day.date, 'long')}</span>
                  </>
                )}
              </h2>

              {booking ? (
                <ol
                  className="tt-flow-day"
                  aria-label={
                    isClosed
                      ? t('browse.closedAllDay')
                      : t('timetable.dayLabel', { day: dayName(day.date, 'long') })
                  }
                >
                  {renderBookingDay(day, booking)}
                </ol>
              ) : (
                <ol
                  className="tt-track"
                  aria-label={
                    isClosed
                      ? t('browse.closedAllDay')
                      : t('timetable.dayLabel', { day: dayName(day.date, 'long') })
                  }
                >
                  {HOURS.slice(1, -1).map(hour => (
                    <li
                      key={`line-${hour}`}
                      className="tt-line"
                      aria-hidden="true"
                      style={{
                        top: `${((hour * 60 - TIMETABLE_START_MINUTE) / TOTAL_MINUTES) * 100}%`,
                      }}
                    />
                  ))}
                  {day.blocks.map(block => renderBlock(block, day.date))}
                </ol>
              )}
            </section>
          );
        })}
      </div>
    </div>
  );
}
