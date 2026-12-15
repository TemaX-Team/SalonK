
import {
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';

import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';

import { ApiError } from '@/shared/api/apiClient';

import {
  getResourceSchedule,
  makeReservation,
  addReservationNote,
} from '../helpers/resourceScheduleApi';

import type {
  ResourceSchedule,
  ResourceType,
  ReservationResponse,
} from '../helpers/resourceScheduleTypes';

import {
  today,
  formatDate,
  formatTime,
} from '../helpers/resourceScheduleUtils';

import {
  DURATIONS,
  OPENING_HOUR,
  CLOSING_HOUR,
  SLOT_INTERVAL,
  getMonthRange,
  getMonthDates,
  changeMonth,
  getStartTime,
  getAvailableStartTimes,
  isReservationAvailable,
} from '../helpers/reservationAvailability';

import './AddReservationModal.css';

import type { ArtistSelection } from '../helpers/resourceScheduleApi';

interface AddReservationModalProps {
  artistId?: number;
  artists?: ArtistSelection[];
  isOwner?: boolean;
  onClose: () => void;
  onReservationCreated: (
    reservation: ReservationResponse,
  ) => void;
}

type Step =
  | 'details'
  | 'confirming'
  | 'conflict'
  | 'confirmed'
  | 'noteSaved';

interface Alternative {
  resourceType: ResourceType;
  date: string;
  startMinutes: number;
}

function getErrorCode(error: unknown): string {
  if (error instanceof ApiError) {
    try {
      const body = JSON.parse(error.responseBody);

      if (typeof body.code === 'string') {
        return body.code;
      }
    } catch {
      // Fall back to the generic error.
    }
  }

  return 'UNKNOWN_ERROR';
}

function ResourceIcon({ type }: { type: ResourceType }) {
  return (
    <svg
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {type === 'Bed' ? (
        <>
          <path d="M3 18V5" />
          <path d="M3 15H21" />
          <path d="M21 18V11" />
          <path d="M3 11H21V15" />
          <rect x="5" y="7" width="5" height="4" rx="1" />
          <path d="M12 11V8H18A3 3 0 0 1 21 11" />
        </>
      ) : (
        <>
          <rect x="6" y="3" width="12" height="10" rx="2" />
          <rect x="4" y="13" width="16" height="4" rx="1" />
          <path d="M6 17V21" />
          <path d="M18 17V21" />
        </>
      )}
    </svg>
  );
}

export default function AddReservationModal({
  artistId,
  artists = [],
  isOwner = false,
  onClose,
  onReservationCreated,
}: AddReservationModalProps) {
  const { t, i18n } = useTranslation('reservation');

  const locale = i18n.resolvedLanguage?.startsWith('fr')
    ? 'fr-CA'
    : 'en-CA';

  const [step, setStep] = useState<Step>('details');

  const [resourceType, setResourceType] =
    useState<ResourceType>('Bed');

  const [month, setMonth] = useState(
    today().slice(0, 7),
  );

  const [date, setDate] = useState('');
  const [duration, setDuration] = useState(60);

  const [startMinutes, setStartMinutes] =
    useState<number | null>(null);

  const [schedule, setSchedule] =
    useState<ResourceSchedule[]>([]);

  const [loadedMonth, setLoadedMonth] = useState('');
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);

  const [refreshKey, setRefreshKey] = useState(0);
  const [error, setError] = useState('');

  const [reservation, setReservation] =
    useState<ReservationResponse | null>(null);

  const [note, setNote] = useState('');
  const [noteError, setNoteError] = useState('');
  const [savingNote, setSavingNote] = useState(false);

  const [selectedAlternative, setSelectedAlternative] =
    useState<Alternative | null>(null);

  const [now, setNow] = useState(Date.now);
  const [selectedArtistId, setSelectedArtistId] =
    useState<number | null>(null);

    const selectedArtist = artists.find(
    (artist) => artist.artistId === selectedArtistId,
    );

    const effectiveArtistId = isOwner
    ? selectedArtist?.artistId ?? null
    : artistId ?? null;

  const requestInProgress = useRef(false);
  const dialogRef = useRef<HTMLDivElement>(null);

  const busy = step === 'confirming' || savingNote;

  const scheduleReady =
    !loading &&
    !loadError &&
    loadedMonth === month;

  useEffect(() => {
    const interval = window.setInterval(() => {
      setNow(Date.now());
    }, 30_000);

    return () => window.clearInterval(interval);
  }, []);

  useEffect(() => {
    const controller = new AbortController();

    async function loadSchedule() {
      setLoading(true);
      setLoadError(false);
      setLoadedMonth('');

      try {
        const range = getMonthRange(month);

        const result = await getResourceSchedule(
          range.start,
          range.end,
          controller.signal,
        );

        if (!controller.signal.aborted) {
          setSchedule(result);
          setLoadedMonth(month);
        }
      } catch {
        if (!controller.signal.aborted) {
          setSchedule([]);
          setLoadError(true);
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }

    void loadSchedule();

    return () => controller.abort();
  }, [month, refreshKey]);

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    const previousFocus =
      document.activeElement as HTMLElement | null;

    document.body.style.overflow = 'hidden';
    dialogRef.current?.focus();

    return () => {
      document.body.style.overflow = previousOverflow;
      previousFocus?.focus();
    };
  }, []);

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape' && !busy) {
        onClose();
      }

      if (event.key !== 'Tab') return;

      const elements = dialogRef.current?.querySelectorAll<
        HTMLElement
      >(
        'button:not([disabled]), ' +
        'select:not([disabled]), ' +
        'textarea:not([disabled]), ' +
        '[href], [tabindex="0"]',
      );

      if (!elements?.length) {
        event.preventDefault();
        return;
      }

      const first = elements[0];
      const last = elements[elements.length - 1];

      if (
        event.shiftKey &&
        (
          document.activeElement === first ||
          document.activeElement === dialogRef.current
        )
      ) {
        event.preventDefault();
        last.focus();
      } else if (
        !event.shiftKey &&
        document.activeElement === last
      ) {
        event.preventDefault();
        first.focus();
      }
    }

    document.addEventListener('keydown', handleKeyDown);

    return () => {
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [busy, onClose]);

  const monthDates = useMemo(
    () => getMonthDates(month),
    [month],
  );

  const availabilityByDate = useMemo(() => {
    const result = new Map<string, number[]>();

    if (!scheduleReady) return result;

    for (const day of monthDates) {
      result.set(
        day,
        getAvailableStartTimes(
          schedule,
          resourceType,
          day,
          duration,
          now,
        ),
      );
    }

    return result;
  }, [
    scheduleReady,
    schedule,
    monthDates,
    resourceType,
    duration,
    now,
  ]);

  const availableTimes =
    availabilityByDate.get(date) ?? [];

  const allTimes = Array.from(
    {
      length:
        ((CLOSING_HOUR - OPENING_HOUR) * 60) /
        SLOT_INTERVAL,
    },
    (_, index) =>
      OPENING_HOUR * 60 + index * SLOT_INTERVAL,
  );

  const firstWeekday =
    (
      new Date(`${month}-01T12:00:00Z`).getUTCDay() +
      6
    ) % 7;

  const weekdayLabels = Array.from(
    { length: 7 },
    (_, index) => {
      return new Intl.DateTimeFormat(locale, {
        weekday: 'short',
        timeZone: 'UTC',
      }).format(
        new Date(Date.UTC(2026, 0, 5 + index)),
      );
    },
  );

  const monthLabel = new Intl.DateTimeFormat(locale, {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(
    new Date(`${month}-01T12:00:00Z`),
  );

    const validSelection =
        effectiveArtistId !== null &&
        scheduleReady &&
        date !== '' &&
        startMinutes !== null &&
        availableTimes.includes(startMinutes);

  const alternatives = useMemo<Alternative[]>(() => {
    if (
      step !== 'conflict' ||
      !scheduleReady ||
      !date ||
      startMinutes === null
    ) {
      return [];
    }

    const result: Alternative[] = [];

    const sameResourceTimes = getAvailableStartTimes(
      schedule,
      resourceType,
      date,
      duration,
      now,
    );

    const nextTime = sameResourceTimes.find(
      (time) => time > startMinutes,
    );

    if (nextTime !== undefined) {
      result.push({
        resourceType,
        date,
        startMinutes: nextTime,
      });
    }

    const otherType =
      resourceType === 'Chair' ? 'Bed' : 'Chair';

    if (
      isReservationAvailable(
        schedule,
        otherType,
        date,
        startMinutes,
        duration,
        now,
      )
    ) {
      result.push({
        resourceType: otherType,
        date,
        startMinutes,
      });
    }

    return result;
  }, [
    step,
    scheduleReady,
    schedule,
    date,
    startMinutes,
    resourceType,
    duration,
    now,
  ]);

  function errorMessage(code: string) {
    return t(`errors.${code}`, {
      defaultValue: t('booking.genericError'),
    });
  }

  function resourceLabel(type: ResourceType) {
    return t(`booking.resources.${type}`);
  }

  function timeLabel(day: string, minutes: number) {
    return formatTime(
      getStartTime(day, minutes).toISOString(),
      locale,
    );
  }

  function durationLabel(minutes: number) {
    if (minutes < 60) {
      return t('booking.minutes', {
        count: minutes,
      });
    }

    const hours = Math.floor(minutes / 60);
    const remaining = minutes % 60;

    return remaining === 0
      ? t('booking.hours', { count: hours })
      : t('booking.hoursAndMinutes', {
          hours,
          minutes: remaining,
        });
  }

  function changeResource(type: ResourceType) {
    setResourceType(type);
    setStartMinutes(null);
    setError('');
  }

  function changeDuration(value: number) {
    setDuration(value);
    setStartMinutes(null);
    setError('');
  }

  function navigateMonth(amount: number) {
    setMonth((current) => changeMonth(current, amount));
    setDate('');
    setStartMinutes(null);
    setError('');
    setLoading(true);
  }

  function selectDate(value: string) {
    setDate(value);
    setStartMinutes(null);
    setError('');
  }

  async function submitReservation(
    alternative?: Alternative,
  ) {
    if (
        requestInProgress.current ||
        effectiveArtistId === null
        ) {
        return;
        }

    const selected = alternative ?? {
      resourceType,
      date,
      startMinutes,
    };

    if (
      !scheduleReady ||
      selected.startMinutes === null ||
      !selected.date ||
      !isReservationAvailable(
        schedule,
        selected.resourceType,
        selected.date,
        selected.startMinutes,
        duration,
        Date.now(),
      )
    ) {
      setError('SELECTION_UNAVAILABLE');
      return;
    }

    requestInProgress.current = true;

    setError('');
    setSelectedAlternative(null);
    setResourceType(selected.resourceType);
    setDate(selected.date);
    setStartMinutes(selected.startMinutes);
    setStep('confirming');

    try {
      const result = await makeReservation(
        effectiveArtistId,
        {
            resourceType: selected.resourceType,
            startTime: getStartTime(
            selected.date,
            selected.startMinutes,
            ).toISOString(),
            durationMinutes: duration,
        },
    );

      setReservation(result);
      setStep('confirmed');

      onReservationCreated(result);
    } catch (exception) {
      const code = getErrorCode(exception);

      setError(code);

      if (
        code === 'NO_AVAILABLE_RESOURCES' ||
        code === 'RESERVATION_CONFLICT'
      ) {
        setStep('conflict');
        setLoading(true);
        setRefreshKey((value) => value + 1);
      } else {
        setStep('details');
      }
    } finally {
      requestInProgress.current = false;
    }
  }

    async function saveNote() {
    if (
        !reservation ||
        requestInProgress.current ||
        effectiveArtistId === null
    ) {
        return;
    }

    if (!note.trim()) {
      setNoteError('INVALID_NOTE');
      return;
    }

    if (note.length > 300) {
      setNoteError('NOTE_TOO_LONG');
      return;
    }

    requestInProgress.current = true;

    setSavingNote(true);
    setNoteError('');

    try {
      const result = await addReservationNote(
        effectiveArtistId,
        reservation.reservationId,
        {
            note: note.trim(),
        },
        );

      setReservation(result);
      setStep('noteSaved');
    } catch (exception) {
      setNoteError(getErrorCode(exception));
    } finally {
      setSavingNote(false);
      requestInProgress.current = false;
    }
  }

  function returnToDetails() {
    setStep('details');
    setError('');
    setStartMinutes(null);
    setSelectedAlternative(null);
  }

  const title =
    step === 'confirming'
      ? t('booking.confirmingTitle')
      : step === 'conflict'
        ? t('booking.conflictTitle')
        : step === 'confirmed'
          ? t('booking.confirmedTitle')
          : step === 'noteSaved'
            ? t('booking.noteSavedTitle')
            : error
              ? t('booking.invalidTitle')
              : t('booking.title');

  const eyebrow =
    step === 'confirming'
      ? t('booking.pleaseWait')
      : step === 'conflict'
        ? t('booking.resourceUnavailable')
        : step === 'confirmed'
          ? noteError
            ? t('booking.noteNotSaved')
            : t('booking.reservationConfirmed')
          : step === 'noteSaved'
            ? t('booking.noteSaved')
            : error
              ? t('booking.detailsNeedAttention')
              : t('booking.reservationDetails');

  const dateError = error === 'RESERVATION_IN_PAST';

  const timeError = [
    'INVALID_START_TIME',
    'INVALID_START_TIME_INCREMENT',
    'RESERVATION_IN_PAST',
    'SELECTION_UNAVAILABLE',
  ].includes(error);

  const durationError = error === 'INVALID_DURATION';
  const resourceError = error === 'INVALID_RESOURCE_TYPE';

  function renderSummary() {
    if (!reservation) return null;

    const bookedStart = formatTime(
      reservation.startTime,
      locale,
    );

    const bookedEnd = formatTime(
      reservation.endTime,
      locale,
    );

    const bookedDate = new Intl.DateTimeFormat(locale, {
      timeZone: 'America/Toronto',
      weekday: 'short',
      month: 'long',
      day: 'numeric',
      year: 'numeric',
    }).format(new Date(reservation.startTime));

    return (
      <div className="sk-booking-summary">
        <div className="sk-booking-summary-top">
          <strong>{t('booking.salon')}</strong>

          <span className="sk-booking-confirmed-label">
            ✓ {t('booking.confirmed')}
          </span>
        </div>

        <div className="sk-booking-summary-details">
          {bookedDate} · {bookedStart}–{bookedEnd}
          {' · '}
          {resourceLabel(reservation.resourceType)}
        </div>
        {isOwner && selectedArtist && (
        <div className="sk-booking-selected-artist">
            <span>{t('booking.artist')}</span>
            <strong>{selectedArtist.name}</strong>
        </div>
        )}
        <small>
          {t('booking.reference', {
            id: reservation.reservationId,
          })}
        </small>
      </div>
    );
  }

  return createPortal(
    <div className="sk-booking-overlay">
      <div
        className="sk-booking-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="sk-booking-title"
        tabIndex={-1}
        ref={dialogRef}
      >
        <button
          type="button"
          className="sk-booking-close"
          onClick={onClose}
          disabled={busy}
          aria-label={t('booking.close')}
        >
          ×
        </button>

        <header className="sk-booking-header">
          <span className="sk-booking-eyebrow">
            {eyebrow}
          </span>

          <h2 id="sk-booking-title">{title}</h2>

          <p>
            {step === 'confirmed'
              ? t('booking.confirmedDescription')
              : step === 'noteSaved'
                ? t('booking.noteSavedDescription')
                : step === 'conflict'
                  ? t('booking.conflictDescription')
                  : step === 'confirming'
                    ? t('booking.confirmingDescription')
                    : t('booking.description')}
          </p>
        </header>

        {(step === 'details' ||
          step === 'confirming') && (
          <>
            {step === 'confirming' && (
              <div
                className="sk-booking-alert sk-booking-info"
                role="status"
              >
                <span className="sk-booking-spinner" />

                <div>
                  <strong>
                    {t('booking.sending')}
                  </strong>

                  <p>{t('booking.keepOpen')}</p>
                </div>
              </div>
            )}

            {error && step === 'details' && (
              <div
                className="sk-booking-alert sk-booking-error"
                role="alert"
              >
                {errorMessage(error)}
              </div>
            )}

            <div className="sk-booking-salon">
              <strong>{t('booking.salon')}</strong>

              <span>
                {t('booking.openingHours')}
              </span>
            </div>



            <fieldset
              disabled={busy}
              className="sk-booking-fieldset"
            >
                {isOwner && (
                    <div className="sk-booking-field sk-booking-artist-field">
                        <label htmlFor="sk-booking-artist">
                        {t('booking.artist')}
                        </label>

                        <select
                        id="sk-booking-artist"
                        value={selectedArtistId ?? ''}
                        onChange={(event) => {
                            setSelectedArtistId(
                                event.target.value
                                ? Number(event.target.value)
                                : null,
                            );

                            setError('');
                            setSelectedAlternative(null);
                            }}
                        disabled={artists.length === 0}
                        required
                        >
                        <option value="" disabled>
                            {t('booking.selectArtist')}
                        </option>

                        {artists.map((artist) => (
                            <option
                            key={artist.artistId}
                            value={artist.artistId}
                            >
                            {artist.name}
                            </option>
                        ))}
                        </select>

                        {artists.length === 0 && (
                        <p className="sk-booking-artist-empty">
                            {t('booking.noArtists')}
                        </p>
                        )}
                    </div>
                    )}
              <div className="sk-booking-field sk-booking-resource-field">
                <label>
                  {t('booking.resource')}
                </label>

                <div className="sk-booking-resources">
                  {(['Bed', 'Chair'] as const).map(
                    (type) => (
                      <button
                        type="button"
                        key={type}
                        aria-pressed={resourceType === type}
                        className={
                          'sk-booking-resource ' +
                          (resourceType === type
                            ? 'is-selected'
                            : '')
                        }
                        onClick={() =>
                          changeResource(type)
                        }
                      >
                        <span className="sk-booking-resource-content">
                            <ResourceIcon type={type} />
                            {resourceLabel(type)}
                        </span>

                        <span className="sk-booking-radio" />
                      </button>
                    ),
                  )}
                </div>

                {resourceError && (
                  <small className="sk-booking-field-error">
                    {errorMessage(error)}
                  </small>
                )}
              </div>

              <div className="sk-booking-field sk-booking-duration-field">
                <label htmlFor="sk-booking-duration">
                  {t('booking.duration')}
                </label>

                <select
                  id="sk-booking-duration"
                  value={duration}
                  className={
                    durationError ? 'is-invalid' : ''
                  }
                  aria-invalid={durationError}
                  onChange={(event) =>
                    changeDuration(
                      Number(event.target.value),
                    )
                  }
                >
                  {DURATIONS.map((value) => (
                    <option key={value} value={value}>
                      {durationLabel(value)}
                    </option>
                  ))}
                </select>

                {durationError && (
                  <small className="sk-booking-field-error">
                    {errorMessage(error)}
                  </small>
                )}
              </div>

              <div className="sk-booking-field sk-booking-date-field">
                <label>{t('booking.date')}</label>

                <div
                  className={
                    'sk-booking-calendar ' +
                    (dateError ? 'is-invalid' : '')
                  }
                >
                  <div className="sk-booking-month">
                    <button
                      type="button"
                      aria-label={t('booking.previousMonth')}
                      disabled={
                        month <= today().slice(0, 7)
                      }
                      onClick={() => navigateMonth(-1)}
                    >
                      ‹
                    </button>

                    <strong>{monthLabel}</strong>

                    <button
                      type="button"
                      aria-label={t('booking.nextMonth')}
                      onClick={() => navigateMonth(1)}
                    >
                      ›
                    </button>
                  </div>

                  <div className="sk-booking-calendar-grid">
                    {weekdayLabels.map((day, index) => (
                      <span
                        className="sk-booking-weekday"
                        key={index}
                      >
                        {day}
                      </span>
                    ))}

                    {Array.from(
                      { length: firstWeekday },
                      (_, index) => (
                        <span key={`empty-${index}`} />
                      ),
                    )}

                    {monthDates.map((day) => {
                      const available =
                        (availabilityByDate.get(day)
                          ?.length ?? 0) > 0;

                      return (
                        <button
                          type="button"
                          key={day}
                          disabled={
                            !scheduleReady || !available
                          }
                          aria-label={formatDate(day, locale)}
                          aria-pressed={date === day}
                          onClick={() => selectDate(day)}
                          className={[
                            'sk-booking-day',
                            available
                              ? 'is-available'
                              : '',
                            date === day
                              ? 'is-selected'
                              : '',
                          ].join(' ')}
                        >
                          {Number(day.slice(-2))}

                          {available && (
                            <span className="sk-booking-dot" />
                          )}
                        </button>
                      );
                    })}
                  </div>

                  {loading && (
                    <div
                      className="sk-booking-calendar-message"
                      role="status"
                    >
                      <span className="sk-booking-spinner" />
                      {t('booking.loadingAvailability')}
                    </div>
                  )}

                  {loadError && (
                    <div className="sk-booking-calendar-message">
                      <span>
                        {t('booking.availabilityError')}
                      </span>

                      <button
                        type="button"
                        className="sk-booking-link"
                        onClick={() => {
                          setLoading(true);
                          setRefreshKey(
                            (value) => value + 1,
                          );
                        }}
                      >
                        {t('booking.retry')}
                      </button>
                    </div>
                  )}

                  {scheduleReady && (
                    <div className="sk-booking-legend">
                      <span>
                        <i className="available" />
                        {t('booking.available')}
                      </span>

                      <span>
                        <i className="unavailable" />
                        {t('booking.unavailable')}
                      </span>
                    </div>
                  )}
                </div>

                {dateError && (
                  <small className="sk-booking-field-error">
                    {errorMessage(error)}
                  </small>
                )}
              </div>

              <div className="sk-booking-field sk-booking-time-field">
                <label>{t('booking.startTime')}</label>

                {!date && (
                  <small className="sk-booking-hint">
                    {t('booking.selectDateFirst')}
                  </small>
                )}

                {date && scheduleReady && (
                  <>
                    {availableTimes.length === 0 && (
                      <div className="sk-booking-alert sk-booking-error">
                        {t('booking.noTimes')}
                      </div>
                    )}

                    <div className="sk-booking-times">
                      {allTimes.map((time) => {
                        const available =
                          availableTimes.includes(time);

                        return (
                          <button
                            type="button"
                            key={time}
                            disabled={!available}
                            aria-pressed={
                              startMinutes === time
                            }
                            className={[
                              'sk-booking-time',
                              startMinutes === time
                                ? 'is-selected'
                                : '',
                            ].join(' ')}
                            onClick={() => {
                              setStartMinutes(time);
                              setError('');
                            }}
                          >
                            {timeLabel(date, time)}
                          </button>
                        );
                      })}
                    </div>
                  </>
                )}

                {timeError && (
                  <small className="sk-booking-field-error">
                    {errorMessage(error)}
                  </small>
                )}
              </div>
            </fieldset>

            {date && startMinutes !== null && (
              <div className="sk-booking-preview">
                <strong>
                  {resourceLabel(resourceType)}
                  {' · '}
                  {formatDate(date, locale)}
                </strong>

                <span>
                  {timeLabel(date, startMinutes)}
                  {'–'}
                  {timeLabel(
                    date,
                    startMinutes + duration,
                  )}
                  {' · '}
                  {durationLabel(duration)}
                </span>

                {validSelection && (
                  <span className="sk-booking-availability">
                    ✓ {t('booking.selectionAvailable')}
                  </span>
                )}
              </div>
            )}

            <footer className="sk-booking-actions">
              <button
                type="button"
                className="sk-booking-secondary"
                disabled={busy}
                onClick={onClose}
              >
                {t('booking.cancel')}
              </button>

              <button
                type="button"
                className="sk-booking-primary"
                disabled={!validSelection || busy}
                onClick={() => void submitReservation()}
              >
                {busy
                  ? t('booking.confirming')
                  : t('booking.confirm')}
              </button>
            </footer>
          </>
        )}

        {step === 'conflict' && (
          <>
            <div
              role="alert"
              className="sk-booking-alert sk-booking-error"
            >
              {t('booking.availabilityChanged')}
            </div>

            {date && startMinutes !== null && (
              <div className="sk-booking-preview">
                <small>
                  {t('booking.originalSelection')}
                </small>

                <strong>
                  {resourceLabel(resourceType)}
                  {' · '}
                  {formatDate(date, locale)}
                </strong>

                <span>
                  {timeLabel(date, startMinutes)}
                  {'–'}
                  {timeLabel(
                    date,
                    startMinutes + duration,
                  )}
                </span>
              </div>
            )}

            <label className="sk-booking-label">
              {t('booking.chooseAlternative')}
            </label>

            {loading && (
              <p>{t('booking.loadingAvailability')}</p>
            )}

            {loadError && (
              <div className="sk-booking-alert sk-booking-error">
                {t('booking.availabilityError')}
              </div>
            )}

            {scheduleReady &&
              alternatives.length === 0 && (
                <p>{t('booking.noAlternatives')}</p>
              )}

            <div className="sk-booking-alternatives">
              {alternatives.map((alternative) => {
                const selected =
                  selectedAlternative?.resourceType ===
                    alternative.resourceType &&
                  selectedAlternative?.startMinutes ===
                    alternative.startMinutes;

                return (
                  <button
                    type="button"
                    key={
                      alternative.resourceType +
                      alternative.startMinutes
                    }
                    aria-pressed={selected}
                    className={
                      'sk-booking-alternative ' +
                      (selected ? 'is-selected' : '')
                    }
                    onClick={() =>
                      setSelectedAlternative(alternative)
                    }
                  >
                    <strong>
                      {resourceLabel(
                        alternative.resourceType,
                      )}
                      {' · '}
                      {timeLabel(
                        alternative.date,
                        alternative.startMinutes,
                      )}
                      {'–'}
                      {timeLabel(
                        alternative.date,
                        alternative.startMinutes + duration,
                      )}
                    </strong>

                    <small>
                      {alternative.resourceType === resourceType
                        ? t('booking.nextAvailableTime')
                        : t('booking.differentResource')}
                    </small>
                  </button>
                );
              })}
            </div>

            <footer className="sk-booking-actions">
              <button
                type="button"
                className="sk-booking-secondary"
                onClick={returnToDetails}
              >
                {t('booking.chooseAnotherTime')}
              </button>

              <button
                type="button"
                className="sk-booking-primary"
                disabled={
                    effectiveArtistId === null ||
                    !selectedAlternative ||
                    !scheduleReady ||
                    !alternatives.some(
                        (alternative) =>
                        alternative.resourceType ===
                            selectedAlternative.resourceType &&
                        alternative.startMinutes ===
                            selectedAlternative.startMinutes,
                    )
                    }
                onClick={() => {
                  if (selectedAlternative) {
                    void submitReservation(
                      selectedAlternative,
                    );
                  }
                }}
              >
                {t('booking.confirmAlternative')}
              </button>
            </footer>
          </>
        )}

        {step === 'confirmed' && (
          <>
            {renderSummary()}

            {noteError && (
              <div
                className="sk-booking-alert sk-booking-error"
                role="alert"
              >
                <strong>
                  {errorMessage(noteError)}
                </strong>

                <p>
                  {t('booking.reservationStillConfirmed')}
                </p>
              </div>
            )}

            <div className="sk-booking-field">
              <div className="sk-booking-note-heading">
                <label htmlFor="sk-booking-note">
                  {t('booking.noteLabel')}
                </label>

                <small>
                  {t('booking.optionalNotSaved')}
                </small>
              </div>

              <textarea
                id="sk-booking-note"
                rows={5}
                value={note}
                disabled={savingNote}
                aria-invalid={
                  note.length > 300 || !!noteError
                }
                className={
                  note.length > 300 || noteError
                    ? 'is-invalid'
                    : ''
                }
                placeholder={t('booking.notePlaceholder')}
                onChange={(event) => {
                  setNote(event.target.value);
                  setNoteError('');
                }}
              />

              <div className="sk-booking-note-counter">
                <small>
                  {t('booking.notePrivacy')}
                </small>

                <small
                  className={
                    note.length > 300
                      ? 'sk-booking-field-error'
                      : ''
                  }
                >
                  {note.length} / 300
                </small>
              </div>

              {note.length > 300 && (
                <small className="sk-booking-field-error">
                  {t('booking.removeCharacters', {
                    count: note.length - 300,
                  })}
                </small>
              )}

              <small className="sk-booking-hint">
                {t('booking.noteLimit')}
              </small>
            </div>

            <footer className="sk-booking-actions">
              <button
                type="button"
                className="sk-booking-secondary"
                disabled={savingNote}
                onClick={onClose}
              >
                {t('booking.skipNote')}
              </button>

              <button
                type="button"
                className="sk-booking-primary"
                disabled={
                  savingNote ||
                  !note.trim() ||
                  note.length > 300
                }
                onClick={() => void saveNote()}
              >
                {savingNote
                  ? t('booking.savingNote')
                  : t('booking.saveNote')}
              </button>
            </footer>
          </>
        )}

        {step === 'noteSaved' && (
          <>
            <div
              role="status"
              className="sk-booking-alert sk-booking-info"
            >
              <strong>
                ✓ {t('booking.noteSaved')}
              </strong>

              <p>{t('booking.noteShared')}</p>
            </div>

            {renderSummary()}

            <div className="sk-booking-field">
              <label>{t('booking.noteLabel')}</label>

              <div className="sk-booking-saved-note">
                {note.trim()}
              </div>
            </div>

            <footer className="sk-booking-actions">
              <button
                type="button"
                className="sk-booking-primary"
                onClick={onClose}
              >
                {t('booking.backToSchedule')}
              </button>
            </footer>
          </>
        )}
      </div>
    </div>,
    document.body,
  );
}
