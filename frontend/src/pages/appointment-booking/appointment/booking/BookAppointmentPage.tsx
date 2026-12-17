import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '@/auth/AuthContext';
import { ROLES } from '@/auth/roles';
import type { OwnerClientSummary } from '@/pages/client-management/owner/helpers/ownerClientTypes';
import ClientPicker from './ClientPicker';
import {
  getServices,
  serviceName,
  type SalonService,
} from '@/pages/appointment-booking/service/servicesApi';
import {
  ApiError,
  bookAppointment,
  getBookableStarts,
  getMySchedule,
  type BookedAppointment,
} from '../client/clientApi';
import type { ClientScheduleResponse } from '../client/clientTypes';
import ClientTimetable from '../client/ClientTimetable';
import {
  addDays,
  salonTime,
  salonToday,
  toScheduleDays,
  withPastUnavailable,
} from '../client/scheduleBlocks';
import WaiverSigningStep from '@/pages/client-management/waiver/client/WaiverSigningStep';
import { waiverTitle } from '@/pages/client-management/waiver/waiversApi';
import './BookAppointmentPage.css';

type ServicesState =
  | { status: 'loading' }
  | { status: 'loaded'; services: SalonService[] }
  | { status: 'error' };

type ScheduleState =
  | { status: 'loading' }
  | { status: 'loaded'; data: ClientScheduleResponse }
  | { status: 'error'; code: string };

/** Errors that mean "pick another time" (the schedule is reloaded). */
const TIME_ERRORS = ['TIME_UNAVAILABLE', 'NO_RESOURCE_AVAILABLE', 'INVALID_START_TIME'];

/**
 * Price without a currency sign, as the client asked for the booking page:
 * whole numbers ("50"), cents only when there are some ("49,99"). (The shared
 * formatPrice, used by the services pages, keeps the "$".)
 */
function formatAmount(amount: number, language: string): string {
  return new Intl.NumberFormat(language.startsWith('fr') ? 'fr-CA' : 'en-CA', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(amount);
}

/** End of an appointment, in salon time ("HH:mm"). */
function endTime(start: string, minutes: number): string {
  return new Intl.DateTimeFormat('en-GB', {
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
    timeZone: 'America/Toronto',
  }).format(new Date(Date.parse(start) + minutes * 60_000));
}

/**
 * SLK-27 / UC02 Book appointment: pick one or more services, pick a time on
 * the timetable, review the details and total, then confirm. Payment is not
 * part of this ticket.
 */
export default function BookAppointmentPage() {
  const { t, i18n } = useTranslation(['client', 'auth']);
  const { getAccessToken, role } = useAuth();
  const [params] = useSearchParams();

  // SLK-27: the owner can book for a client (e.g. on the phone); they pick
  // the client first, then the same steps apply.
  const isOwner = role === ROLES.Owner;
  const [forClient, setForClient] = useState<OwnerClientSummary | null>(null);
  const forClientId = isOwner ? forClient?.clientId : undefined;
  const ready = !isOwner || forClient !== null;

  const language = i18n.language;
  const locale = language.startsWith('fr') ? 'fr-CA' : 'en-CA';

  const [servicesState, setServicesState] = useState<ServicesState>({ status: 'loading' });
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [week, setWeek] = useState<string>(() => salonToday());
  const [schedule, setSchedule] = useState<ScheduleState>({ status: 'loading' });
  const [refreshKey, setRefreshKey] = useState(0);
  const [selectedStart, setSelectedStart] = useState<string | null>(null);
  // starts: null when the backend could not answer (the schedule alone is used then).
  const [bookable, setBookable] = useState<{ key: string; starts: Set<string> | null } | null>(null);
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorCode, setErrorCode] = useState<string | null>(null);
  const [booked, setBooked] = useState<BookedAppointment | null>(null);

  const confirmationHeading = useRef<HTMLHeadingElement>(null);
  // Fill out waiver: whether every waiver the chosen services require is signed.
  const [waiversReady, setWaiversReady] = useState(false);
  const [waiversMissing, setWaiversMissing] = useState(false);
  const waiversHeading = useRef<HTMLHeadingElement>(null);
  const preselected = useRef(false);

  useEffect(() => {
    let active = true;

    getServices()
      .then(services => {
        if (!active) {
          return;
        }
        setServicesState({ status: 'loaded', services });

        // Coming from a service's page: /book?serviceId=3
        const fromUrl = Number(params.get('serviceId'));
        if (
          !preselected.current &&
          services.some(service => service.serviceId === fromUrl)
        ) {
          setSelectedIds([fromUrl]);
        }
        preselected.current = true;
      })
      .catch(() => {
        if (active) {
          setServicesState({ status: 'error' });
        }
      });

    return () => {
      active = false;
    };
  }, [params]);

  useEffect(() => {
    if (!ready) {
      return;
    }

    const controller = new AbortController();

    getAccessToken()
      .then(token => getMySchedule(week, 'week', token, controller.signal, forClientId))
      .then(data => {
        if (!controller.signal.aborted) {
          setSchedule({ status: 'loaded', data });
        }
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted) {
          setSchedule({
            status: 'error',
            code: error instanceof ApiError ? error.code : 'GENERIC',
          });
        }
      });

    return () => controller.abort();
  }, [week, refreshKey, getAccessToken, ready, forClientId]);

  // Times the backend really accepts for the chosen services (it also checks
  // that a chair or bed is free), so we never offer a time that will be refused.
  const bookableKey = `${forClientId ?? ''}|${week}|${refreshKey}|${[...selectedIds].sort((a, b) => a - b).join(',')}`;

  useEffect(() => {
    if (selectedIds.length === 0 || !ready) {
      return;
    }

    const controller = new AbortController();

    getAccessToken()
      .then(token =>
        getBookableStarts(
          selectedIds.map(String),
          week,
          'week',
          token,
          controller.signal,
          forClientId,
        ),
      )
      .then(starts => {
        if (!controller.signal.aborted) {
          setBookable({ key: bookableKey, starts: new Set(starts) });
        }
      })
      .catch(() => {
        // Booking itself still checks everything; the timetable just falls
        // back to the schedule.
        if (!controller.signal.aborted) {
          setBookable({ key: bookableKey, starts: null });
        }
      });

    return () => controller.abort();
  }, [bookableKey, selectedIds, week, getAccessToken, ready, forClientId]);

  useEffect(() => {
    if (booked) {
      confirmationHeading.current?.focus();
    }
  }, [booked]);

  const services = servicesState.status === 'loaded' ? servicesState.services : [];
  const chosen = services.filter(service => selectedIds.includes(service.serviceId));
  const totalMinutes = chosen.reduce((sum, service) => sum + service.duration, 0);
  const totalPrice = chosen.reduce((sum, service) => sum + service.price, 0);
  // Each waiver the chosen services require, once.
  const chosenWaivers = chosen
    .flatMap(service => service.waivers ?? [])
    .filter((waiver, index, all) => all.findIndex(other => other.waiverId === waiver.waiverId) === index);
  const needsWaivers = chosenWaivers.length > 0;
  // The owner books by phone: the client signs later, from their profile.
  const mustSignNow = needsWaivers && !isOwner;

  // Times already past can't be booked: show them as unavailable, not as free.
  const days = useMemo(() => {
    if (schedule.status !== 'loaded') {
      return [];
    }
    return toScheduleDays(withPastUnavailable(schedule.data.timeSlots));
  }, [schedule]);

  // Only future times can be booked.
  const futureSlots = useMemo(() => {
    const now = Date.now();
    return schedule.status === 'loaded'
      ? schedule.data.timeSlots.filter(slot => Date.parse(slot.startTime) > now)
      : [];
  }, [schedule]);

  function toggleService(serviceId: number) {
    setSelectedIds(current =>
      current.includes(serviceId)
        ? current.filter(id => id !== serviceId)
        : [...current, serviceId],
    );
    setSelectedStart(null);
    setErrorCode(null);
    setWaiversReady(false);
    setWaiversMissing(false);
  }

  function changeWeek(newWeek: string) {
    setSchedule({ status: 'loading' });
    setWeek(newWeek);
  }

  function formatDay(iso: string): string {
    const [year, month, day] = iso.slice(0, 10).split('-').map(Number);
    return new Intl.DateTimeFormat(locale, {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
      timeZone: 'UTC',
    }).format(new Date(Date.UTC(year, month - 1, day)));
  }

  async function confirm() {
    if (!selectedStart || chosen.length === 0) {
      return;
    }

    if (mustSignNow && !waiversReady) {
      setErrorCode(null);
      setWaiversMissing(true);
      waiversHeading.current?.focus();
      return;
    }

    setSubmitting(true);
    setErrorCode(null);

    try {
      const token = await getAccessToken();
      const result = await bookAppointment(
        {
          // Kept in the order the services are listed.
          serviceIds: chosen.map(service => String(service.serviceId)),
          startTime: selectedStart,
          notes: notes.trim() || undefined,
        },
        token,
        forClientId,
      );
      setBooked(result);
    } catch (error) {
      const code = error instanceof ApiError ? error.code : 'GENERIC';
      setErrorCode(code);

      if (TIME_ERRORS.includes(code)) {
        setSelectedStart(null);
        setSchedule({ status: 'loading' });
        setRefreshKey(key => key + 1);
      }
    } finally {
      setSubmitting(false);
    }
  }

  function chooseClient(client: OwnerClientSummary | null) {
    setForClient(client);
    setSelectedStart(null);
    setErrorCode(null);
    setSchedule({ status: 'loading' });
  }

  function bookAnother() {
    setBooked(null);
    setForClient(null);
    setSelectedIds([]);
    setSelectedStart(null);
    setNotes('');
    setErrorCode(null);
    setWaiversReady(false);
    setWaiversMissing(false);
    setSchedule({ status: 'loading' });
    setRefreshKey(key => key + 1);
  }

  if (booked) {
    const name = (s: BookedAppointment['services'][number]) =>
      language.startsWith('fr') ? s.nameFr : s.nameEn;

    return (
      <main className="book-appointment container py-4">
        <section className="book-confirmation" aria-labelledby="book-confirmed">
          <h1 id="book-confirmed" ref={confirmationHeading} tabIndex={-1}>
            {t('book.confirmed.title')}
          </h1>
          {booked.confirmationSent && (
            <p role="status">
              {isOwner && forClient
                ? t('book.confirmed.sentToClient', { name: forClient.fullName })
                : t('book.confirmed.sent')}
            </p>
          )}

          <dl className="book-summary">
            {isOwner && forClient && (
              <>
                <dt>{t('book.review.client')}</dt>
                <dd>{forClient.fullName}</dd>
              </>
            )}
            <dt>{t('book.review.date')}</dt>
            <dd>{formatDay(booked.startTime)}</dd>
            <dt>{t('book.review.time')}</dt>
            <dd>
              {salonTime(booked.startTime)} – {salonTime(booked.endTime)}
            </dd>
            <dt>{t('book.review.services')}</dt>
            <dd>
              <ul>
                {booked.services.map(service => (
                  <li key={service.serviceId}>
                    <span>{name(service)}</span>
                    <span className="book-summary-meta">
                      {t('book.minutes', { count: service.durationMinutes })}
                    </span>
                  </li>
                ))}
              </ul>
            </dd>
            <dt className="book-summary-total">{t('book.review.total')}</dt>
            <dd className="book-summary-total">
              <strong>{formatAmount(booked.totalPrice, language)}</strong>
            </dd>
          </dl>

          <div className="book-actions">
            {isOwner ? (
              <Link to="/owner/schedule" className="btn btn-dark">
                {t('book.confirmed.ownerSchedule')}
              </Link>
            ) : (
              <Link to="/client/available-schedule" className="btn btn-dark">
                {t('book.confirmed.viewSchedule')}
              </Link>
            )}
            {!isOwner && (
              <Link to="/client/schedule" className="btn btn-outline-dark">
                {t('book.confirmed.myAppointments')}
              </Link>
            )}
            <button type="button" className="btn btn-outline-dark" onClick={bookAnother}>
              {t('book.confirmed.another')}
            </button>
          </div>
        </section>
      </main>
    );
  }

  return (
    <main className="book-appointment container py-4">
      <header className="mb-4">
        <h1>{t('book.title')}</h1>
        <p className="text-muted">{isOwner ? t('book.ownerIntro') : t('book.intro')}</p>
      </header>

      {/* Owner only: which client the appointment is for */}
      {isOwner && (
        <section className="book-step" aria-labelledby="book-step-client">
          <h2 id="book-step-client">{t('book.client.title')}</h2>
          <ClientPicker value={forClient} onChange={chooseClient} />
        </section>
      )}

      {/* Step 1: services */}
      <section className="book-step" aria-labelledby="book-step-services">
        <h2 id="book-step-services">{t('book.services.title')}</h2>

        {servicesState.status === 'loading' && (
          <p role="status">{t('book.services.loading')}</p>
        )}
        {servicesState.status === 'error' && (
          <div className="alert alert-danger" role="alert">
            {t('book.services.error')}
          </div>
        )}
        {servicesState.status === 'loaded' && (
          <fieldset>
            <legend className="visually-hidden">{t('book.services.legend')}</legend>
            <ul className="book-service-list">
              {services.map(service => {
                const id = `book-service-${service.serviceId}`;
                return (
                  <li key={service.serviceId}>
                    {/* The whole card is the label, so a click anywhere on it ticks the box. */}
                    <label htmlFor={id} className="book-service-card">
                      <input
                        id={id}
                        type="checkbox"
                        className="form-check-input"
                        checked={selectedIds.includes(service.serviceId)}
                        onChange={() => toggleService(service.serviceId)}
                      />
                      <span className="book-service-text">
                        <span className="book-service-name">
                          {serviceName(service, language)}
                        </span>
                        <span className="book-service-meta">
                          {t('book.minutes', { count: service.duration })}
                          {' · '}
                          {formatAmount(service.price, language)}
                        </span>
                      </span>
                    </label>
                  </li>
                );
              })}
            </ul>
          </fieldset>
        )}

        <p className="book-total" aria-live="polite">
          {chosen.length === 0
            ? t('book.services.none')
            : t('book.services.total', {
                count: chosen.length,
                minutes: totalMinutes,
                price: formatAmount(totalPrice, language),
              })}
        </p>
      </section>

      {/* Step 2: time */}
      <section className="book-step" aria-labelledby="book-step-time">
        <h2 id="book-step-time">{t('book.time.title')}</h2>

        {!ready ? (
          <p className="text-muted">{t('book.time.pickClientFirst')}</p>
        ) : chosen.length === 0 ? (
          <p className="text-muted">{t('book.time.pickServicesFirst')}</p>
        ) : (
          <>
            <p className="text-muted">
              {t('book.time.hint', { minutes: totalMinutes })}
            </p>

            <div
              className="client-schedule-navigation mb-3"
              role="toolbar"
              aria-label={t('browse.toolbar')}
            >
              <button
                type="button"
                className="btn btn-outline-dark"
                onClick={() => changeWeek(addDays(week, -7))}
                aria-label={t('browse.previous.week')}
              >
                ‹
              </button>
              <button
                type="button"
                className="btn btn-outline-dark"
                onClick={() => changeWeek(salonToday())}
              >
                {t('browse.today')}
              </button>
              <button
                type="button"
                className="btn btn-outline-dark"
                onClick={() => changeWeek(addDays(week, 7))}
                aria-label={t('browse.next.week')}
              >
                ›
              </button>
            </div>

            <div aria-live="polite">
              {schedule.status === 'loading' && (
                <p role="status">{t('browse.loading')}</p>
              )}
              {schedule.status === 'error' && (
                <div className="alert alert-danger" role="alert">
                  {t(`auth:errors.${schedule.code}`, {
                    defaultValue: t('auth:errors.GENERIC'),
                  })}
                </div>
              )}
            </div>

            {/* Wait for the times the backend accepts, so no button appears
                and then vanishes under the client's finger. */}
            {schedule.status === 'loaded' && bookable?.key !== bookableKey && (
              <p role="status">{t('browse.loading')}</p>
            )}
            {schedule.status === 'loaded' && bookable?.key === bookableKey && (
              <ClientTimetable
                forOwner={isOwner}
                days={days}
                myAppointments={schedule.data.myAppointments}
                today={salonToday()}
                booking={{
                  slots: futureSlots,
                  durationMinutes: totalMinutes,
                  selectedStart,
                  bookableStarts:
                    bookable.starts ?? undefined,
                  summary:
                    chosen.map(service => serviceName(service, language)).join(', ') +
                    ` · ${formatAmount(totalPrice, language)}`,
                  onSelect: start => {
                    setSelectedStart(start);
                    setErrorCode(null);
                  },
                }}
              />
            )}
          </>
        )}
      </section>

      {/* Fill out waiver: the waivers the chosen services require, signed before confirming. */}
      {needsWaivers && (
        <section className="book-step" aria-labelledby="book-step-waivers">
          <h2 id="book-step-waivers" ref={waiversHeading} tabIndex={-1}>
            {t('book.waivers.title')}
          </h2>
          {isOwner ? (
            <>
              <p>{t('waivers.ownerNotice')}</p>
              <ul>
                {chosenWaivers.map(waiver => (
                  <li key={waiver.waiverId}>{waiverTitle(waiver, language)}</li>
                ))}
              </ul>
            </>
          ) : (
            <WaiverSigningStep
              key={chosen.map(service => service.serviceId).join(',')}
              serviceIds={chosen.map(service => service.serviceId)}
              onReadyChange={setWaiversReady}
            />
          )}
        </section>
      )}

      {/* Step 3: review and confirm */}
      <section className="book-step" aria-labelledby="book-step-review">
        <h2 id="book-step-review">{t('book.review.title')}</h2>

        {waiversMissing && mustSignNow && !waiversReady && (
          <div className="alert alert-danger" role="alert">
            {t('book.waivers.signFirst')}
          </div>
        )}

        {errorCode && (
          <div className="alert alert-danger" role="alert">
            {t(`book.errors.${errorCode}`, {
              defaultValue: t('book.errors.GENERIC'),
            })}
          </div>
        )}

        {!selectedStart || chosen.length === 0 ? (
          <p className="text-muted">{t('book.review.pickTimeFirst')}</p>
        ) : (
          <>
            <dl className="book-summary">
              {isOwner && forClient && (
                <>
                  <dt>{t('book.review.client')}</dt>
                  <dd>{forClient.fullName}</dd>
                </>
              )}
              <dt>{t('book.review.date')}</dt>
              <dd>{formatDay(selectedStart)}</dd>
              <dt>{t('book.review.time')}</dt>
              <dd>
                {salonTime(selectedStart)} – {endTime(selectedStart, totalMinutes)}
              </dd>
              <dt>{t('book.review.services')}</dt>
              <dd>
                <ul>
                  {chosen.map(service => (
                    <li key={service.serviceId}>
                      <span>{serviceName(service, language)}</span>
                      {/* Duration only: the price is in the total just below. */}
                      <span className="book-summary-meta">
                        {t('book.minutes', { count: service.duration })}
                      </span>
                    </li>
                  ))}
                </ul>
              </dd>
              <dt>{t('book.review.duration')}</dt>
              <dd>{t('book.minutes', { count: totalMinutes })}</dd>
              <dt className="book-summary-total">{t('book.review.total')}</dt>
              <dd className="book-summary-total">
                <strong>{formatAmount(totalPrice, language)}</strong>
              </dd>
            </dl>

            <div className="book-notes">
              <label htmlFor="book-notes" className="form-label">
                {t('book.review.notes')}
              </label>
              <textarea
                id="book-notes"
                className="form-control"
                rows={3}
                maxLength={2000}
                value={notes}
                onChange={event => setNotes(event.target.value)}
              />
            </div>

            <p className="text-muted">{t('book.review.noPayment')}</p>

            <button
              type="button"
              className="btn btn-dark"
              onClick={confirm}
              disabled={submitting}
              aria-busy={submitting}
            >
              {submitting ? t('book.review.confirming') : t('book.review.confirm')}
            </button>
          </>
        )}
      </section>
    </main>
  );
}
