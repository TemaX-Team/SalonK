import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import {
  blockPeriod,
  getBlockedPeriods,
  removeBlockedPeriod,
  type BlockedPeriod,
  type BlockPeriodError,
  type OverlappingAppointment,
} from './availabilityApi';
import {
  addDays,
  EMPTY_AVAILABILITY_FORM,
  REASON_MAX_LENGTH,
  SALON_TIME_ZONE,
  salonToday,
  toNewBlockedPeriod,
  validateAvailabilityForm,
  type AvailabilityFormErrors,
  type AvailabilityFormField,
  type AvailabilityFormValues,
} from './availabilityForm';
import '../../../service/services.css';
import './OwnerAvailability.css';

type LoadState = 'loading' | 'loaded' | 'error';

// Order on screen; the first invalid field gets focus.
const FIELDS: AvailabilityFormField[] = ['startDate', 'endDate', 'reason'];

const fieldId = (field: AvailabilityFormField) => `blocked-period-${field}`;

function isFrench(language: string) {
  return language.toLowerCase().startsWith('fr');
}

function locale(language: string) {
  return isFrench(language) ? 'fr-CA' : 'en-CA';
}

/** "mardi 22 décembre 2026" / "Tuesday, December 22, 2026" for a YYYY-MM-DD date. */
function formatDate(isoDate: string, language: string) {
  const [year, month, day] = isoDate.split('-').map(Number);
  return new Intl.DateTimeFormat(locale(language), {
    timeZone: 'UTC',
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(new Date(Date.UTC(year, month - 1, day)));
}

function formatAppointmentTime(isoDateTime: string, language: string) {
  return new Intl.DateTimeFormat(locale(language), {
    timeZone: SALON_TIME_ZONE,
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(isoDateTime));
}

function byStartDate(a: BlockedPeriod, b: BlockedPeriod) {
  return a.startDate.localeCompare(b.startDate) || a.endDate.localeCompare(b.endDate);
}

/**
 * SLK-34 Manage appointment availability: the Owner blocks future dates so
 * clients cannot book them, sees the blocked dates and removes them. Appointments
 * already in a period are listed first and never cancelled automatically.
 */
export default function OwnerAvailability() {
  const { t, i18n, ready } = useTranslation('availability');
  const [periods, setPeriods] = useState<BlockedPeriod[]>([]);
  const [loadState, setLoadState] = useState<LoadState>('loading');
  const [values, setValues] = useState<AvailabilityFormValues>(EMPTY_AVAILABILITY_FORM);
  const [errors, setErrors] = useState<AvailabilityFormErrors>({});
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<BlockPeriodError | null>(null);
  const [overlap, setOverlap] = useState<OverlappingAppointment[] | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [removingId, setRemovingId] = useState<number | null>(null);
  const [removeFailed, setRemoveFailed] = useState(false);
  const overlapHeading = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    let active = true;

    getBlockedPeriods()
      .then(loaded => {
        if (active) {
          setPeriods([...loaded].sort(byStartDate));
          setLoadState('loaded');
        }
      })
      .catch(() => {
        if (active) setLoadState('error');
      });

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (overlap) overlapHeading.current?.focus();
  }, [overlap]);

  if (!ready) {
    return <main aria-busy="true" />;
  }

  const language = i18n.language;
  const tomorrow = addDays(salonToday(), 1);

  function describe(period: { startDate: string; endDate: string }) {
    const start = formatDate(period.startDate, language);
    return period.endDate === period.startDate
      ? start
      : t('range', { start, end: formatDate(period.endDate, language) });
  }

  function update(field: AvailabilityFormField, text: string) {
    setValues(previous => ({ ...previous, [field]: text }));
    setErrors(previous => {
      const next = { ...previous };
      delete next[field];
      return next;
    });
    // Changed dates need a new check for appointments.
    setOverlap(null);
    setSaveError(null);
  }

  async function send(confirmOverlap: boolean) {
    setSaving(true);
    setSaveError(null);
    setStatus(null);

    try {
      const result = await blockPeriod(toNewBlockedPeriod(values, confirmOverlap));

      if (result.kind === 'overlap') {
        setOverlap(result.appointments);
        return;
      }

      if (result.kind === 'error') {
        setOverlap(null);
        setSaveError(result.code);
        return;
      }

      const { overlappingAppointments, ...period } = result.period;
      setPeriods(previous => [...previous, period].sort(byStartDate));
      setLoadState('loaded');
      setValues(EMPTY_AVAILABILITY_FORM);
      setOverlap(null);
      const blocked = t('blocked', { dates: describe(period) });
      setStatus(
        overlappingAppointments.length > 0
          ? `${blocked} ${t('stillBooked', { count: overlappingAppointments.length })}`
          : blocked,
      );
    } catch {
      setSaveError('failed');
    } finally {
      setSaving(false);
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const found = validateAvailabilityForm(values, salonToday());
    setErrors(found);
    setSaveError(null);

    const firstInvalid = FIELDS.find(field => found[field]);
    if (firstInvalid) {
      document.getElementById(fieldId(firstInvalid))?.focus();
      return;
    }

    await send(false);
  }

  async function remove(period: BlockedPeriod) {
    setRemovingId(period.blockedPeriodId);
    setRemoveFailed(false);
    setStatus(null);

    try {
      await removeBlockedPeriod(period.blockedPeriodId);
      setPeriods(previous => previous.filter(p => p.blockedPeriodId !== period.blockedPeriodId));
      setStatus(t('removed', { dates: describe(period) }));
    } catch {
      setRemoveFailed(true);
    } finally {
      setRemovingId(null);
    }
  }

  function renderField(field: AvailabilityFormField) {
    const id = fieldId(field);
    const error = errors[field];
    const hasHint = field !== 'startDate';
    const describedBy = [hasHint && `${id}-hint`, error && `${id}-error`].filter(Boolean).join(' ');
    const shared = {
      id,
      name: field,
      value: values[field],
      className: 'owner-availability-input',
      'aria-invalid': error ? true : undefined,
      'aria-describedby': describedBy || undefined,
      disabled: saving,
    };

    return (
      <div className="owner-availability-field" key={field}>
        <label htmlFor={id}>
          {t(`form.${field}`)}
          {field === 'startDate' && (
            <span className="owner-availability-required" aria-hidden="true">
              {' *'}
            </span>
          )}
        </label>
        {field === 'reason' ? (
          <textarea
            {...shared}
            rows={2}
            maxLength={REASON_MAX_LENGTH}
            onChange={event => update(field, event.target.value)}
          />
        ) : (
          <input
            {...shared}
            type="date"
            required={field === 'startDate'}
            min={field === 'endDate' && values.startDate >= tomorrow ? values.startDate : tomorrow}
            onChange={event => update(field, event.target.value)}
          />
        )}
        {hasHint && (
          <p id={`${id}-hint`} className="owner-availability-field-hint">
            {t(`form.${field}Hint`, { max: REASON_MAX_LENGTH })}
          </p>
        )}
        {error && (
          <p id={`${id}-error`} className="owner-availability-field-error">
            {t(`errors.${error}`, { max: REASON_MAX_LENGTH })}
          </p>
        )}
      </div>
    );
  }

  return (
    <main className="services-page owner-availability">
      <section className="page-hero">
        <p className="page-hero__overline">{t('workspace')}</p>
        <h1 className="page-hero__title">{t('title')}</h1>
        <p className="page-hero__subtitle">{t('intro')}</p>
      </section>

      <div className="services-content">
        {status && (
          <p role="status" className="owner-availability-success">
            {status}
          </p>
        )}

        <section className="owner-availability-card" aria-labelledby="blocked-period-form-title">
          <h2 id="blocked-period-form-title">{t('form.title')}</h2>
          <p className="owner-availability-hint">{t('form.requiredHint')}</p>

          {saveError && (
            <p role="alert" className="owner-availability-error">
              {t(`saveErrors.${saveError}`)}
            </p>
          )}

          <form noValidate aria-labelledby="blocked-period-form-title" onSubmit={submit}>
            <div className="owner-availability-pair">
              {renderField('startDate')}
              {renderField('endDate')}
            </div>
            {renderField('reason')}

            {overlap ? (
              <section
                className="owner-availability-warning"
                aria-labelledby="blocked-period-overlap-title"
              >
                <h3 id="blocked-period-overlap-title" tabIndex={-1} ref={overlapHeading}>
                  {t('overlap.title', { count: overlap.length })}
                </h3>
                <p>{t('overlap.explanation')}</p>
                <ul aria-labelledby="blocked-period-overlap-title">
                  {overlap.map(appointment => {
                    const services = isFrench(language)
                      ? appointment.serviceNamesFr
                      : appointment.serviceNamesEn;
                    return (
                      <li key={appointment.appointmentId}>
                        <strong>{formatAppointmentTime(appointment.startTime, language)}</strong>
                        {' · '}
                        {appointment.clientName}
                        {services.length > 0 && ` · ${services.join(', ')}`}
                      </li>
                    );
                  })}
                </ul>
                <div className="owner-availability-actions">
                  <button
                    type="button"
                    className="owner-availability-primary"
                    disabled={saving}
                    onClick={() => void send(true)}
                  >
                    {t('overlap.confirm')}
                  </button>
                  <button
                    type="button"
                    className="owner-availability-secondary"
                    disabled={saving}
                    onClick={() => setOverlap(null)}
                  >
                    {t('overlap.cancel')}
                  </button>
                </div>
              </section>
            ) : (
              <div className="owner-availability-actions">
                <button type="submit" className="owner-availability-primary" disabled={saving}>
                  {saving ? t('form.saving') : t('form.save')}
                </button>
              </div>
            )}
          </form>
        </section>

        <div className="owner-availability-list-header">
          <h2 id="blocked-periods-title">{t('list.title')}</h2>
          <Link to="/owner/schedule" className="owner-availability-link">
            {t('list.scheduleLink')}
          </Link>
        </div>

        {removeFailed && (
          <p role="alert" className="owner-availability-error">
            {t('list.removeError')}
          </p>
        )}

        {loadState === 'loading' && (
          <p role="status" className="services-message">
            {t('list.loading')}
          </p>
        )}

        {loadState === 'error' && (
          <p role="alert" className="services-message services-message--error">
            {t('list.loadError')}
          </p>
        )}

        {loadState === 'loaded' && periods.length === 0 && (
          <p className="services-message">{t('list.empty')}</p>
        )}

        {periods.length > 0 && (
          <ul className="owner-availability-list" aria-labelledby="blocked-periods-title">
            {periods.map(period => {
              const dates = describe(period);
              return (
                <li key={period.blockedPeriodId} className="owner-availability-item">
                  <div>
                    <p className="owner-availability-dates">{dates}</p>
                    {period.reason && (
                      <p className="owner-availability-reason">{period.reason}</p>
                    )}
                  </div>
                  <button
                    type="button"
                    className="owner-availability-secondary"
                    disabled={removingId !== null}
                    aria-label={t('list.removeLabel', { dates })}
                    onClick={() => void remove(period)}
                  >
                    {removingId === period.blockedPeriodId ? t('list.removing') : t('list.remove')}
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </main>
  );
}
