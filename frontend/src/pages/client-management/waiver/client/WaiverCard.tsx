import { useRef, useState, type FormEvent, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import {
  signWaiver,
  waiverBody,
  waiverTitle,
  WaiverOutdatedError,
  type RequiredWaiver,
  type SignedWaiver,
} from '../waiversApi';
import {
  EMPTY_SIGNATURE_FORM,
  toSignWaiverRequest,
  validateWaiverSignature,
  type WaiverSignatureErrors,
} from './waiverSignatureForm';
import { formatSignedDate } from './waiverDates';
import './WaiverSigning.css';

export interface WaiverCardProps {
  waiver: RequiredWaiver;
  onSigned: (signedWaiver: SignedWaiver) => void;
  onOutdated: () => void;
  /** Shown under the title, such as the appointment that needs the waiver. */
  note?: ReactNode;
}

/**
 * Fill out waiver: one waiver to read and sign, on the booking page or the profile.
 * Its text to read, then the box to tick and the name to type. The version shown
 * is the one signed; an outdated version calls onOutdated so the list reloads.
 */
export default function WaiverCard({ waiver, onSigned, onOutdated, note }: WaiverCardProps) {
  const { t, i18n } = useTranslation('client', { keyPrefix: 'waivers' });
  const language = i18n.language;
  const [values, setValues] = useState(EMPTY_SIGNATURE_FORM);
  const [errors, setErrors] = useState<WaiverSignatureErrors>({});
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState(false);
  const [justSigned, setJustSigned] = useState(false);
  const agreeInput = useRef<HTMLInputElement>(null);
  const nameInput = useRef<HTMLInputElement>(null);

  const id = `waiver-${waiver.waiverId}`;
  const title = waiverTitle(waiver, language);
  const nameHelpId = `${id}-name-help`;
  const nameErrorId = `${id}-name-error`;
  const agreeErrorId = `${id}-agree-error`;

  async function sign(event: FormEvent) {
    event.preventDefault();

    const found = validateWaiverSignature(values);
    setErrors(found);
    setSaveError(false);

    if (found.agreed) {
      agreeInput.current?.focus();
      return;
    }
    if (found.signedName) {
      nameInput.current?.focus();
      return;
    }

    setSaving(true);
    try {
      const signedWaiver = await signWaiver(toSignWaiverRequest(waiver, values, language));
      setJustSigned(true);
      onSigned(signedWaiver);
    } catch (error) {
      if (error instanceof WaiverOutdatedError) {
        onOutdated();
      } else {
        setSaveError(true);
      }
    } finally {
      setSaving(false);
    }
  }

  const signedOn = waiver.signedDate ? t('signed', { date: formatSignedDate(waiver.signedDate, language) }) : null;

  return (
    <article className="waiver-signing-card" aria-labelledby={`${id}-title`}>
      <h3 id={`${id}-title`} className="waiver-signing-card__title">
        {title}
      </h3>
      {note && <p className="waiver-signing-card__note">{note}</p>}

      {/* Long waivers scroll here; the keyboard can reach and scroll it too. */}
      <div
        className="waiver-signing-card__text"
        role="region"
        aria-label={t('textLabel', { title })}
        tabIndex={0}
      >
        {waiverBody(waiver, language)}
      </div>

      {waiver.signed ? (
        <p className="waiver-signing-card__signed" role={justSigned ? 'status' : undefined}>
          {signedOn}
        </p>
      ) : (
        <form className="waiver-signing-card__form" noValidate onSubmit={sign}>
          <div className="form-check">
            <input
              ref={agreeInput}
              id={`${id}-agree`}
              type="checkbox"
              className={`form-check-input${errors.agreed ? ' is-invalid' : ''}`}
              checked={values.agreed}
              onChange={event => setValues(current => ({ ...current, agreed: event.target.checked }))}
              aria-invalid={errors.agreed ? true : undefined}
              aria-describedby={errors.agreed ? agreeErrorId : undefined}
            />
            <label className="form-check-label" htmlFor={`${id}-agree`}>
              {t('agree')}
            </label>
            {errors.agreed && (
              <p id={agreeErrorId} className="invalid-feedback d-block">
                {t('errors.agreeRequired')}
              </p>
            )}
          </div>

          <div>
            <label className="form-label" htmlFor={`${id}-name`}>
              {t('signedName')}
            </label>
            <input
              ref={nameInput}
              id={`${id}-name`}
              type="text"
              autoComplete="name"
              className={`form-control${errors.signedName ? ' is-invalid' : ''}`}
              value={values.signedName}
              onChange={event => setValues(current => ({ ...current, signedName: event.target.value }))}
              aria-invalid={errors.signedName ? true : undefined}
              aria-describedby={errors.signedName ? `${nameHelpId} ${nameErrorId}` : nameHelpId}
            />
            <p id={nameHelpId} className="form-text">
              {t('signedNameHelp')}
            </p>
            {errors.signedName && (
              <p id={nameErrorId} className="invalid-feedback d-block">
                {t(errors.signedName === 'tooLong' ? 'errors.nameTooLong' : 'errors.nameRequired')}
              </p>
            )}
          </div>

          {saveError && (
            <p role="alert" className="alert alert-danger">
              {t('errors.saveError')}
            </p>
          )}

          <button type="submit" className="btn btn-dark" disabled={saving} aria-busy={saving}>
            {saving ? t('signing') : t('sign')}
          </button>
        </form>
      )}
    </article>
  );
}
