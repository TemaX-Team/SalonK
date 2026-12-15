import { useEffect, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import clockIcon from '@/assets/icons/clock-muted.svg';
import { getWaivers, waiverTitle, type Waiver } from '@/pages/client-management/waiver/waiversApi';
import { formatPrice } from '@/shared/utils/formatPrice';
import {
  createService,
  getServices,
  RESOURCE_TYPES,
  serviceDescription,
  serviceName,
  type ResourceType,
  type SalonService,
} from '../servicesApi';
import {
  DESCRIPTION_MAX_LENGTH,
  DURATION_STEP_MINUTES,
  EMPTY_SERVICE_FORM,
  MAX_DURATION_MINUTES,
  NAME_MAX_LENGTH,
  toNewService,
  validateServiceForm,
  type ServiceFormErrors,
  type ServiceFormField,
  type ServiceFormValues,
} from './serviceForm';
import '../services.css';
import './OwnerServices.css';

type TextField = Exclude<ServiceFormField, 'resourcesNeeded' | 'waiverRequired' | 'waiverIds'>;

interface TextFieldConfig {
  field: TextField;
  required: boolean;
  multiline?: boolean;
  inputMode?: 'numeric' | 'decimal';
  maxLength?: number;
  /** Shown under the field at all times, so the rule is known before typing. */
  hintKey?: string;
  /** A number field that steps through the allowed values (arrows, spinner). */
  steps?: { min: number; max: number; step: number };
}

// The order here is the order on screen, and the first invalid field gets focus.
const TEXT_FIELDS: TextFieldConfig[] = [
  { field: 'nameFr', required: true, maxLength: NAME_MAX_LENGTH },
  { field: 'nameEn', required: true, maxLength: NAME_MAX_LENGTH },
  { field: 'descriptionFr', required: false, multiline: true, maxLength: DESCRIPTION_MAX_LENGTH },
  { field: 'descriptionEn', required: false, multiline: true, maxLength: DESCRIPTION_MAX_LENGTH },
  {
    field: 'duration',
    required: true,
    inputMode: 'numeric',
    hintKey: 'durationHint',
    steps: { min: DURATION_STEP_MINUTES, max: MAX_DURATION_MINUTES, step: DURATION_STEP_MINUTES },
  },
  { field: 'price', required: true, inputMode: 'decimal' },
];

const RESOURCE_OPTIONS: { type: ResourceType; labelKey: string }[] = [
  { type: RESOURCE_TYPES.Chair, labelKey: 'resourceChair' },
  { type: RESOURCE_TYPES.Bed, labelKey: 'resourceBed' },
];

const fieldId = (field: ServiceFormField) => `new-service-${field}`;

type LoadState = 'loading' | 'loaded' | 'error';

const NEEDS_WAIVER_ID = 'new-service-waiver-required';
const WAIVER_ERROR_ID = 'new-service-waivers-error';
const waiverOptionId = (waiverId: number) => `new-service-waiver-${waiverId}`;

/**
 * Add Service: the Owner sees the salon's current services and adds new ones.
 * New services are active, so they appear in the public catalogue at once.
 * Assign waiver to service: a new service can require waivers from the Waivers page.
 */
export default function OwnerServices() {
  const { t, i18n, ready } = useTranslation('owner');
  const [services, setServices] = useState<SalonService[]>([]);
  const [loadState, setLoadState] = useState<LoadState>('loading');
  const [formOpen, setFormOpen] = useState(false);
  const [values, setValues] = useState<ServiceFormValues>(EMPTY_SERVICE_FORM);
  const [errors, setErrors] = useState<ServiceFormErrors>({});
  const [saving, setSaving] = useState(false);
  const [saveFailed, setSaveFailed] = useState(false);
  const [createdName, setCreatedName] = useState<string | null>(null);
  // The waivers to choose from load the first time the owner says a waiver is required.
  const [waiverOptions, setWaiverOptions] = useState<Waiver[]>([]);
  const [waiverLoadState, setWaiverLoadState] = useState<LoadState | 'idle'>('idle');

  useEffect(() => {
    let active = true;

    getServices()
      .then(loaded => {
        if (active) {
          setServices(loaded);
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

  if (!ready) {
    return <main aria-busy="true" />;
  }

  const language = i18n.language;

  function openForm() {
    setCreatedName(null);
    setFormOpen(true);
  }

  function closeForm() {
    setFormOpen(false);
    setValues(EMPTY_SERVICE_FORM);
    setErrors({});
    setSaveFailed(false);
  }

  function clearError(field: ServiceFormField) {
    setErrors(previous => {
      const next = { ...previous };
      delete next[field];
      return next;
    });
  }

  function updateText(field: TextField, text: string) {
    setValues(previous => ({ ...previous, [field]: text }));
    clearError(field);
  }

  function toggleResource(type: ResourceType) {
    setValues(previous => ({
      ...previous,
      resourcesNeeded: previous.resourcesNeeded.includes(type)
        ? previous.resourcesNeeded.filter(needed => needed !== type)
        : [...previous.resourcesNeeded, type],
    }));
  }

  function loadWaivers() {
    setWaiverLoadState('loading');
    getWaivers()
      .then(loaded => {
        setWaiverOptions(loaded.filter(waiver => waiver.active));
        setWaiverLoadState('loaded');
      })
      .catch(() => setWaiverLoadState('error'));
  }

  function toggleWaiverRequired() {
    const required = !values.waiverRequired;
    setValues(previous => ({ ...previous, waiverRequired: required }));
    clearError('waiverIds');
    if (required && (waiverLoadState === 'idle' || waiverLoadState === 'error')) loadWaivers();
  }

  function toggleWaiver(waiverId: number) {
    setValues(previous => ({
      ...previous,
      waiverIds: previous.waiverIds.includes(waiverId)
        ? previous.waiverIds.filter(id => id !== waiverId)
        : [...previous.waiverIds, waiverId],
    }));
    clearError('waiverIds');
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const found = validateServiceForm(values);
    setErrors(found);
    setSaveFailed(false);

    const firstInvalid = TEXT_FIELDS.find(({ field }) => found[field]);
    if (firstInvalid) {
      document.getElementById(fieldId(firstInvalid.field))?.focus();
      return;
    }

    if (found.waiverIds) {
      const firstOption = waiverOptions[0];
      document
        .getElementById(firstOption ? waiverOptionId(firstOption.waiverId) : NEEDS_WAIVER_ID)
        ?.focus();
      return;
    }

    setSaving(true);
    try {
      const created = await createService(toNewService(values));
      setServices(previous => [...previous, created]);
      setLoadState('loaded');
      setCreatedName(serviceName(created, language));
      closeForm();
    } catch {
      setSaveFailed(true);
    } finally {
      setSaving(false);
    }
  }

  // A button for a feature that is not built yet: announced as unavailable, does nothing.
  function renderComingSoon(id: string, labelKey: string) {
    return (
      <div className="owner-services-placeholder">
        <button
          type="button"
          className="owner-services-secondary"
          aria-disabled="true"
          aria-describedby={`${id}-soon`}
        >
          {t(`serviceManagement.${labelKey}`)}
        </button>
        <span id={`${id}-soon`} className="owner-services-soon">
          {t('serviceManagement.comingSoon')}
        </span>
      </div>
    );
  }

  function errorMessage(config: TextFieldConfig) {
    const error = errors[config.field];
    return error
      ? t(`serviceManagement.errors.${error}`, { max: config.maxLength })
      : null;
  }

  function renderField(config: TextFieldConfig) {
    const { field, required, multiline, inputMode, hintKey, steps } = config;
    const id = fieldId(field);
    const message = errorMessage(config);
    const describedBy = [hintKey && `${id}-hint`, message && `${id}-error`]
      .filter(Boolean)
      .join(' ');
    const shared = {
      id,
      name: field,
      value: values[field],
      required,
      className: 'owner-services-input',
      'aria-invalid': message ? true : undefined,
      'aria-describedby': describedBy || undefined,
    };

    return (
      <div className="owner-services-field" key={field}>
        <label htmlFor={id}>
          {t(`serviceManagement.${field}`)}
          {required && (
            <span className="owner-services-required" aria-hidden="true">
              {' *'}
            </span>
          )}
        </label>
        {multiline ? (
          <textarea
            {...shared}
            rows={3}
            onChange={event => updateText(field, event.target.value)}
          />
        ) : (
          <input
            {...shared}
            type={steps ? 'number' : 'text'}
            inputMode={inputMode}
            min={steps?.min}
            max={steps?.max}
            step={steps?.step}
            onChange={event => updateText(field, event.target.value)}
          />
        )}
        {hintKey && (
          <p id={`${id}-hint`} className="owner-services-field-hint">
            {t(`serviceManagement.${hintKey}`)}
          </p>
        )}
        {message && (
          <p id={`${id}-error`} className="owner-services-field-error">
            {message}
          </p>
        )}
      </div>
    );
  }

  const waiverError = errors.waiverIds ? t(`serviceManagement.errors.${errors.waiverIds}`) : null;
  const hasWaiverOptions = waiverLoadState === 'loaded' && waiverOptions.length > 0;

  function renderWaiverChoices() {
    if (waiverLoadState === 'loading') {
      return <p className="owner-services-field-hint">{t('serviceManagement.waiversLoading')}</p>;
    }

    if (waiverLoadState === 'error') {
      return (
        <p className="owner-services-field-error">{t('serviceManagement.waiversLoadError')}</p>
      );
    }

    if (!hasWaiverOptions) {
      return (
        <p className="owner-services-field-hint">
          {t('serviceManagement.noWaivers')}{' '}
          <Link to="/owner/waivers">{t('serviceManagement.addWaiverLink')}</Link>
        </p>
      );
    }

    return (
      <fieldset
        className="owner-services-waivers"
        aria-describedby={waiverError ? WAIVER_ERROR_ID : undefined}
      >
        <legend>{t('serviceManagement.waiversToSign')}</legend>
        <div className="owner-services-checks">
          {waiverOptions.map(waiver => (
            <div className="owner-services-check" key={waiver.waiverId}>
              <input
                id={waiverOptionId(waiver.waiverId)}
                type="checkbox"
                checked={values.waiverIds.includes(waiver.waiverId)}
                onChange={() => toggleWaiver(waiver.waiverId)}
              />
              <label htmlFor={waiverOptionId(waiver.waiverId)}>
                {waiverTitle(waiver, language)}
              </label>
            </div>
          ))}
        </div>
      </fieldset>
    );
  }

  // Names side by side, descriptions full width, then duration beside price.
  const [nameFr, nameEn, descriptionFr, descriptionEn, duration, price] = TEXT_FIELDS;

  // Same hero band and service cards as the public Services page (services.css).
  return (
    <main className="services-page owner-services">
      <section className="page-hero">
        <p className="page-hero__overline">{t('serviceManagement.workspace')}</p>
        <h1 className="page-hero__title">{t('serviceManagement.title')}</h1>
        <p className="page-hero__subtitle">{t('serviceManagement.intro')}</p>
        {!formOpen && (
          <button type="button" className="button-primary page-hero__action" onClick={openForm}>
            {t('serviceManagement.add')}
          </button>
        )}
      </section>

      <div className="services-content">
        {createdName && (
          <p role="status" className="owner-services-success">
            {t('serviceManagement.created', { name: createdName })}
          </p>
        )}

        {formOpen && (
          <section className="owner-services-form-card" aria-labelledby="new-service-title">
            <h2 id="new-service-title">{t('serviceManagement.formTitle')}</h2>
            <p className="owner-services-hint">{t('serviceManagement.requiredHint')}</p>

            {saveFailed && (
              <p role="alert" className="owner-services-error">
                {t('serviceManagement.createError')}
              </p>
            )}

            <form noValidate aria-labelledby="new-service-title" onSubmit={submit}>
              <fieldset>
                <legend>{t('serviceManagement.photo')}</legend>
                {renderComingSoon('new-service-photo', 'addPhoto')}
              </fieldset>

              <div className="owner-services-pair">
                {renderField(nameFr)}
                {renderField(nameEn)}
              </div>
              {renderField(descriptionFr)}
              {renderField(descriptionEn)}
              <div className="owner-services-pair">
                {renderField(duration)}
                {renderField(price)}
              </div>

              <fieldset>
                <legend>{t('serviceManagement.resources')}</legend>
                <div className="owner-services-checks">
                  {RESOURCE_OPTIONS.map(({ type, labelKey }) => (
                    <div className="owner-services-check" key={type}>
                      <input
                        id={`new-service-resource-${type}`}
                        type="checkbox"
                        checked={values.resourcesNeeded.includes(type)}
                        onChange={() => toggleResource(type)}
                      />
                      <label htmlFor={`new-service-resource-${type}`}>
                        {t(`serviceManagement.${labelKey}`)}
                      </label>
                    </div>
                  ))}
                </div>
              </fieldset>

              <fieldset>
                <legend>{t('serviceManagement.waiver')}</legend>
                <div className="owner-services-checks">
                  <div className="owner-services-check">
                    <input
                      id={NEEDS_WAIVER_ID}
                      type="checkbox"
                      checked={values.waiverRequired}
                      aria-describedby={waiverError && !hasWaiverOptions ? WAIVER_ERROR_ID : undefined}
                      onChange={toggleWaiverRequired}
                    />
                    <label htmlFor={NEEDS_WAIVER_ID}>
                      {t('serviceManagement.needsWaiver')}
                    </label>
                  </div>
                </div>
                {values.waiverRequired && renderWaiverChoices()}
                {waiverError && (
                  <p id={WAIVER_ERROR_ID} className="owner-services-field-error">
                    {waiverError}
                  </p>
                )}
              </fieldset>

              <div className="owner-services-actions">
                <button type="submit" className="owner-services-primary" disabled={saving}>
                  {saving ? t('serviceManagement.saving') : t('serviceManagement.save')}
                </button>
                <button
                  type="button"
                  className="owner-services-secondary"
                  onClick={closeForm}
                  disabled={saving}
                >
                  {t('serviceManagement.cancel')}
                </button>
              </div>
            </form>
          </section>
        )}

        <h2 id="owner-services-list-title" className="owner-services-list-title">
          {t('serviceManagement.listTitle')}
        </h2>

        {loadState === 'loading' && (
          <p role="status" className="services-message">
            {t('serviceManagement.loading')}
          </p>
        )}

        {loadState === 'error' && (
          <p role="alert" className="services-message services-message--error">
            {t('serviceManagement.loadError')}
          </p>
        )}

        {loadState === 'loaded' && services.length === 0 && (
          <p className="services-message">{t('serviceManagement.empty')}</p>
        )}

        {services.length > 0 && (
          <ul className="services-grid" aria-labelledby="owner-services-list-title">
            {services.map(service => {
              const description = serviceDescription(service, language);

              return (
                <li key={service.serviceId} className="service-card owner-service-card">
                  <div className="service-card__image" aria-hidden="true" />
                  <div className="service-card__body">
                    <h3 className="service-card__name">{serviceName(service, language)}</h3>
                    {description && (
                      <p className="service-card__description">{description}</p>
                    )}
                    {service.waivers && service.waivers.length > 0 && (
                      <p className="owner-service-card__waivers">
                        {t('serviceManagement.requiredWaivers', {
                          titles: service.waivers
                            .map(waiver => waiverTitle(waiver, language))
                            .join(', '),
                        })}
                      </p>
                    )}
                    <div className="service-card__meta">
                      <span className="service-card__duration">
                        <img src={clockIcon} alt="" width={18} height={18} />
                        {t('serviceManagement.durationMinutes', { count: service.duration })}
                      </span>
                      <p className="service-card__price">
                        {formatPrice(service.price, language)}
                      </p>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </main>
  );
}
