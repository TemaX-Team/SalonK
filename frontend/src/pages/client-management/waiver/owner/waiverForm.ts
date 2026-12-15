import type { NewWaiver, Waiver } from '../waiversApi';

/**
 * The Owner's waiver form, checked with the same rules as the API
 * (CreateWaiverDTO) so mistakes are explained before anything is sent.
 * The same form adds a waiver or saves the next version of one.
 */
export type WaiverFormValues = NewWaiver;

export type WaiverFormField = keyof WaiverFormValues;

export type WaiverFormError = 'required' | 'tooLong';

export type WaiverFormErrors = Partial<Record<WaiverFormField, WaiverFormError>>;

export const TITLE_MAX_LENGTH = 150;
export const BODY_MAX_LENGTH = 20000;

export const EMPTY_WAIVER_FORM: WaiverFormValues = {
  titleFr: '',
  titleEn: '',
  bodyFr: '',
  bodyEn: '',
};

/** The fields in the order they appear on screen, with their length limits. */
export const WAIVER_FIELD_LIMITS: [WaiverFormField, number][] = [
  ['titleFr', TITLE_MAX_LENGTH],
  ['titleEn', TITLE_MAX_LENGTH],
  ['bodyFr', BODY_MAX_LENGTH],
  ['bodyEn', BODY_MAX_LENGTH],
];

function check(value: string, max: number): WaiverFormError | undefined {
  const text = value.trim();
  if (!text) return 'required';
  return text.length > max ? 'tooLong' : undefined;
}

export function validateWaiverForm(values: WaiverFormValues): WaiverFormErrors {
  const checks = WAIVER_FIELD_LIMITS.map(
    ([field, max]) => [field, check(values[field], max)] as const,
  );

  return Object.fromEntries(checks.filter(([, error]) => error !== undefined));
}

/** Turns a form that passed validateWaiverForm into the API request. */
export function toNewWaiver(values: WaiverFormValues): NewWaiver {
  return {
    titleFr: values.titleFr.trim(),
    titleEn: values.titleEn.trim(),
    bodyFr: values.bodyFr.trim(),
    bodyEn: values.bodyEn.trim(),
  };
}

/** An edit starts from the waiver's current version. */
export function fromWaiver(waiver: Waiver): WaiverFormValues {
  return {
    titleFr: waiver.titleFr,
    titleEn: waiver.titleEn,
    bodyFr: waiver.bodyFr,
    bodyEn: waiver.bodyEn,
  };
}

/**
 * Whether an edit says the same as the current version. Saving it would make
 * clients sign again for no change, so the page does not send it.
 */
export function isSameAsWaiver(values: WaiverFormValues, waiver: Waiver): boolean {
  const edited = toNewWaiver(values);
  return (
    edited.titleFr === waiver.titleFr &&
    edited.titleEn === waiver.titleEn &&
    edited.bodyFr === waiver.bodyFr &&
    edited.bodyEn === waiver.bodyEn
  );
}
