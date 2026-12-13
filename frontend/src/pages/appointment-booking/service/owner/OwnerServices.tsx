import { useEffect, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { formatPrice } from '@/shared/utils/formatPrice';
import {
  createService,
  getServices,
  RESOURCE_TYPES,
  serviceName,
  type ResourceType,
  type SalonService,
} from '../servicesApi';
import {
  DESCRIPTION_MAX_LENGTH,
  EMPTY_SERVICE_FORM,
  NAME_MAX_LENGTH,
  toNewService,
  validateServiceForm,
  type ServiceFormErrors,
  type ServiceFormField,
  type ServiceFormValues,
} from './serviceForm';

type TextField = Exclude<ServiceFormField, 'resourcesNeeded'>;

interface TextFieldConfig {
  field: TextField;
  required: boolean;
  multiline?: boolean;
  inputMode?: 'numeric' | 'decimal';
  maxLength?: number;
}

// The order here is the order on screen, and the first invalid field gets focus.
const TEXT_FIELDS: TextFieldConfig[] = [
  { field: 'nameFr', required: true, maxLength: NAME_MAX_LENGTH },
  { field: 'nameEn', required: true, maxLength: NAME_MAX_LENGTH },
  { field: 'descriptionFr', required: false, multiline: true, maxLength: DESCRIPTION_MAX_LENGTH },
  { field: 'descriptionEn', required: false, multiline: true, maxLength: DESCRIPTION_MAX_LENGTH },
  { field: 'duration', required: true, inputMode: 'numeric' },
  { field: 'price', required: true, inputMode: 'decimal' },
];

const RESOURCE_OPTIONS: { type: ResourceType; labelKey: string }[] = [
  { type: RESOURCE_TYPES.Chair, labelKey: 'resourceChair' },
  { type: RESOURCE_TYPES.Bed, labelKey: 'resourceBed' },
];

const fieldId = (field: ServiceFormField) => `new-service-${field}`;

type LoadState = 'loading' | 'loaded' | 'error';

/**
 * Add Service: the Owner sees the salon's current services and adds new ones.
 * New services are active, so they appear in the public catalogue at once.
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

  function errorMessage(config: TextFieldConfig) {
    const error = errors[config.field];
    return error
      ? t(`serviceManagement.errors.${error}`, { max: config.maxLength })
      : null;
  }

  function renderField(config: TextFieldConfig) {
    const { field, required, multiline, inputMode } = config;
    const id = fieldId(field);
    const message = errorMessage(config);
    const shared = {
      id,
      name: field,
      value: values[field],
      required,
      className: `form-control${message ? ' is-invalid' : ''}`,
      'aria-invalid': message ? true : undefined,
      'aria-describedby': message ? `${id}-error` : undefined,
    };

    return (
      <div className="mb-3" key={field}>
        <label htmlFor={id} className="form-label">
          {t(`serviceManagement.${field}`)}
          {required && <span aria-hidden="true"> *</span>}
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
            type="text"
            inputMode={inputMode}
            onChange={event => updateText(field, event.target.value)}
          />
        )}
        {message && (
          <div id={`${id}-error`} className="invalid-feedback">
            {message}
          </div>
        )}
      </div>
    );
  }

  return (
    <main className="container py-4">
      <h1>{t('serviceManagement.title')}</h1>
      <p>{t('serviceManagement.intro')}</p>

      {createdName && (
        <p role="status" className="alert alert-success">
          {t('serviceManagement.created', { name: createdName })}
        </p>
      )}

      {formOpen ? (
        <section className="card mb-4" aria-labelledby="new-service-title">
          <div className="card-body">
            <h2 id="new-service-title" className="h4">
              {t('serviceManagement.formTitle')}
            </h2>
            <p className="text-body-secondary">{t('serviceManagement.requiredHint')}</p>

            {saveFailed && (
              <p role="alert" className="alert alert-danger">
                {t('serviceManagement.createError')}
              </p>
            )}

            <form noValidate aria-labelledby="new-service-title" onSubmit={submit}>
              {TEXT_FIELDS.map(renderField)}

              <fieldset className="mb-3">
                <legend className="form-label fs-6">{t('serviceManagement.resources')}</legend>
                {RESOURCE_OPTIONS.map(({ type, labelKey }) => (
                  <div className="form-check form-check-inline" key={type}>
                    <input
                      id={`new-service-resource-${type}`}
                      type="checkbox"
                      className="form-check-input"
                      checked={values.resourcesNeeded.includes(type)}
                      onChange={() => toggleResource(type)}
                    />
                    <label htmlFor={`new-service-resource-${type}`} className="form-check-label">
                      {t(`serviceManagement.${labelKey}`)}
                    </label>
                  </div>
                ))}
              </fieldset>

              <div className="d-flex gap-2">
                <button type="submit" className="btn btn-dark" disabled={saving}>
                  {saving ? t('serviceManagement.saving') : t('serviceManagement.save')}
                </button>
                <button
                  type="button"
                  className="btn btn-outline-dark"
                  onClick={closeForm}
                  disabled={saving}
                >
                  {t('serviceManagement.cancel')}
                </button>
              </div>
            </form>
          </div>
        </section>
      ) : (
        <button type="button" className="btn btn-dark mb-4" onClick={openForm}>
          {t('serviceManagement.add')}
        </button>
      )}

      <section aria-labelledby="owner-services-list-title">
        <h2 id="owner-services-list-title" className="h4">
          {t('serviceManagement.listTitle')}
        </h2>

        {loadState === 'loading' && <p role="status">{t('serviceManagement.loading')}</p>}

        {loadState === 'error' && (
          <p role="alert" className="alert alert-danger">
            {t('serviceManagement.loadError')}
          </p>
        )}

        {loadState === 'loaded' && services.length === 0 && (
          <p>{t('serviceManagement.empty')}</p>
        )}

        {services.length > 0 && (
          <ul className="list-group" aria-labelledby="owner-services-list-title">
            {services.map(service => (
              <li
                key={service.serviceId}
                className="list-group-item d-flex justify-content-between flex-wrap gap-2"
              >
                <span className="fw-semibold">{serviceName(service, language)}</span>
                <span>
                  {t('serviceManagement.durationMinutes', { count: service.duration })}
                  {' · '}
                  {formatPrice(service.price, language)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}
