import { useEffect, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { waiverTitle } from '@/pages/client-management/waiver/waiversApi';
import { RESOURCE_TYPES, type ResourceType, type ServiceWaiver } from '../servicesApi';
import {
  DESCRIPTION_MAX_LENGTH,
  DURATION_STEP_MINUTES,
  MAX_DURATION_MINUTES,
  NAME_MAX_LENGTH,
  validateServiceForm,
  type ServiceFormErrors,
  type ServiceFormField,
  type ServiceFormValues,
} from './serviceForm';
import type { WaiverOptions } from './useWaiverOptions';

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

interface WaiverChoice {
  waiverId: number;
  label: string;
}

export interface OwnerServiceFormProps {
  /** Prefix of every id in the form, so the Add form and the Edit window can be open together. */
  idPrefix: string;
  /** The id of the heading that names the form. */
  labelledBy: string;
  initialValues: ServiceFormValues;
  /** The waivers the service already requires: one retired since stays a choice. */
  currentWaivers?: ServiceWaiver[];
  waivers: WaiverOptions;
  submitLabel: string;
  /** Shown when onSubmit fails; what was typed stays. */
  errorMessage: string;
  /** Saves the checked values; throws when saving failed. */
  onSubmit: (values: ServiceFormValues) => Promise<void>;
  onCancel: () => void;
  /** Tells the parent while saving, so it can keep its window open. */
  onSavingChange?: (saving: boolean) => void;
  /** Puts focus in the first field when the form appears (the Edit window). */
  focusFirstField?: boolean;
}

/**
 * Add Service and Edit service (OWN-SLK-75): the Owner's service form. It is
 * checked with the same rules as the API, the first mistake gets focus, and
 * the waivers to choose from load when the service requires one.
 */
export default function OwnerServiceForm({
  idPrefix,
  labelledBy,
  initialValues,
  currentWaivers = [],
  waivers,
  submitLabel,
  errorMessage,
  onSubmit,
  onCancel,
  onSavingChange,
  focusFirstField = false,
}: OwnerServiceFormProps) {
  const { t, i18n } = useTranslation('owner');
  const language = i18n.language;
  const [values, setValues] = useState<ServiceFormValues>(initialValues);
  const [errors, setErrors] = useState<ServiceFormErrors>({});
  const [saving, setSaving] = useState(false);
  const [saveFailed, setSaveFailed] = useState(false);

  const fieldId = (field: ServiceFormField) => `${idPrefix}-${field}`;
  const needsWaiverId = `${idPrefix}-waiver-required`;
  const waiverErrorId = `${idPrefix}-waivers-error`;
  const waiverOptionId = (waiverId: number) => `${idPrefix}-waiver-${waiverId}`;

  const { load: loadWaivers } = waivers;
  const startsWithWaivers = initialValues.waiverRequired;

  useEffect(() => {
    if (focusFirstField) document.getElementById(`${idPrefix}-nameFr`)?.focus();
    if (startsWithWaivers) loadWaivers();
    // Only when the form appears: later changes come from the Owner.
  }, []);

  // The active waivers, then any the service requires that were retired since.
  const waiverChoices: WaiverChoice[] = [
    ...waivers.options.map(waiver => ({
      waiverId: waiver.waiverId,
      label: waiverTitle(waiver, language),
    })),
    ...currentWaivers
      .filter(current => !waivers.options.some(option => option.waiverId === current.waiverId))
      .map(retired => ({
        waiverId: retired.waiverId,
        label: t('serviceManagement.retiredWaiver', { title: waiverTitle(retired, language) }),
      })),
  ];

  function changeSaving(next: boolean) {
    setSaving(next);
    onSavingChange?.(next);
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

  function toggleWaiverRequired() {
    const required = !values.waiverRequired;
    setValues(previous => ({ ...previous, waiverRequired: required }));
    clearError('waiverIds');
    if (required) loadWaivers();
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
      const firstChoice = waiverChoices[0];
      document
        .getElementById(firstChoice ? waiverOptionId(firstChoice.waiverId) : needsWaiverId)
        ?.focus();
      return;
    }

    changeSaving(true);
    try {
      await onSubmit(values);
    } catch {
      setSaveFailed(true);
    } finally {
      changeSaving(false);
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

  function renderField(config: TextFieldConfig) {
    const { field, required, multiline, inputMode, hintKey, steps } = config;
    const id = fieldId(field);
    const error = errors[field];
    const message = error ? t(`serviceManagement.errors.${error}`, { max: config.maxLength }) : null;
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
  const hasWaiverChoices = waivers.state === 'loaded' && waiverChoices.length > 0;

  function renderWaiverChoices() {
    if (waivers.state === 'loading' || waivers.state === 'idle') {
      return <p className="owner-services-field-hint">{t('serviceManagement.waiversLoading')}</p>;
    }

    if (waivers.state === 'error') {
      return (
        <p className="owner-services-field-error">{t('serviceManagement.waiversLoadError')}</p>
      );
    }

    if (!hasWaiverChoices) {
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
        aria-describedby={waiverError ? waiverErrorId : undefined}
      >
        <legend>{t('serviceManagement.waiversToSign')}</legend>
        <div className="owner-services-checks">
          {waiverChoices.map(choice => (
            <div className="owner-services-check" key={choice.waiverId}>
              <input
                id={waiverOptionId(choice.waiverId)}
                type="checkbox"
                checked={values.waiverIds.includes(choice.waiverId)}
                onChange={() => toggleWaiver(choice.waiverId)}
              />
              <label htmlFor={waiverOptionId(choice.waiverId)}>{choice.label}</label>
            </div>
          ))}
        </div>
      </fieldset>
    );
  }

  // Names side by side, descriptions full width, then duration beside price.
  const [nameFr, nameEn, descriptionFr, descriptionEn, duration, price] = TEXT_FIELDS;

  return (
    <>
      <p className="owner-services-hint">{t('serviceManagement.requiredHint')}</p>

      {saveFailed && (
        <p role="alert" className="owner-services-error">
          {errorMessage}
        </p>
      )}

      <form noValidate aria-labelledby={labelledBy} onSubmit={submit}>
        <fieldset>
          <legend>{t('serviceManagement.photo')}</legend>
          {renderComingSoon(`${idPrefix}-photo`, 'addPhoto')}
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
                  id={`${idPrefix}-resource-${type}`}
                  type="checkbox"
                  checked={values.resourcesNeeded.includes(type)}
                  onChange={() => toggleResource(type)}
                />
                <label htmlFor={`${idPrefix}-resource-${type}`}>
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
                id={needsWaiverId}
                type="checkbox"
                checked={values.waiverRequired}
                aria-describedby={waiverError && !hasWaiverChoices ? waiverErrorId : undefined}
                onChange={toggleWaiverRequired}
              />
              <label htmlFor={needsWaiverId}>{t('serviceManagement.needsWaiver')}</label>
            </div>
          </div>
          {values.waiverRequired && renderWaiverChoices()}
          {waiverError && (
            <p id={waiverErrorId} className="owner-services-field-error">
              {waiverError}
            </p>
          )}
        </fieldset>

        <div className="owner-services-actions">
          <button type="submit" className="owner-services-primary" disabled={saving}>
            {saving ? t('serviceManagement.saving') : submitLabel}
          </button>
          <button
            type="button"
            className="owner-services-secondary"
            onClick={onCancel}
            disabled={saving}
          >
            {t('serviceManagement.cancel')}
          </button>
        </div>
      </form>
    </>
  );
}
