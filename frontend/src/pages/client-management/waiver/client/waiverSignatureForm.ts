import type { RequiredWaiver, SignWaiverRequest } from '../waiversApi';

/**
 * Fill out waiver: the client's signature form, checked with the same rules as
 * the API (SignWaiverDTO), so a waiver is never sent with information missing.
 * The client ticks that they agree and types their full name to sign.
 */
export interface WaiverSignatureFormValues {
  agreed: boolean;
  signedName: string;
}

export type WaiverSignatureErrors = Partial<{
  agreed: 'required';
  signedName: 'required' | 'tooLong';
}>;

export const SIGNED_NAME_MAX_LENGTH = 150;

export const EMPTY_SIGNATURE_FORM: WaiverSignatureFormValues = { agreed: false, signedName: '' };

export function validateWaiverSignature(values: WaiverSignatureFormValues): WaiverSignatureErrors {
  const errors: WaiverSignatureErrors = {};
  const name = values.signedName.trim();

  if (!values.agreed) errors.agreed = 'required';
  if (!name) errors.signedName = 'required';
  else if (name.length > SIGNED_NAME_MAX_LENGTH) errors.signedName = 'tooLong';

  return errors;
}

/** Signs the version shown, in the language it was read in. */
export function toSignWaiverRequest(
  waiver: RequiredWaiver,
  values: WaiverSignatureFormValues,
  language: string,
): SignWaiverRequest {
  return {
    waiverId: waiver.waiverId,
    waiverVersionId: waiver.waiverVersionId,
    signedName: values.signedName.trim(),
    agreed: values.agreed,
    language: language.toLowerCase().startsWith('fr') ? 'fr' : 'en',
  };
}
