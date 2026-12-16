import { describe, expect, it } from 'vitest';
import {
  EMPTY_SIGNATURE_FORM,
  SIGNED_NAME_MAX_LENGTH,
  toSignWaiverRequest,
  validateWaiverSignature,
  type WaiverSignatureFormValues,
} from '@/pages/client-management/waiver/client/waiverSignatureForm';
import type { RequiredWaiver } from '@/pages/client-management/waiver/waiversApi';

// Fill out waiver: a waiver can't be signed with information missing. The form
// follows the same rules as the API (SignWaiverDTO), so the client is told before
// anything is sent.

const valid: WaiverSignatureFormValues = { agreed: true, signedName: 'Maria Garcia' };

const waiver: RequiredWaiver = {
  waiverId: 3,
  waiverVersionId: 32,
  versionNumber: 2,
  titleFr: 'Extensions de cils',
  titleEn: 'Eyelash extensions',
  bodyFr: 'Je comprends les risques.',
  bodyEn: 'I understand the risks.',
  signed: false,
  signedAt: null,
};

describe('validateWaiverSignature', () => {
  it('accepts a ticked box and a name', () => {
    expect(validateWaiverSignature(valid)).toEqual({});
  });

  it('starts empty, and an empty form needs both the box and the name', () => {
    expect(EMPTY_SIGNATURE_FORM).toEqual({ agreed: false, signedName: '' });
    expect(validateWaiverSignature(EMPTY_SIGNATURE_FORM)).toEqual({
      agreed: 'required',
      signedName: 'required',
    });
  });

  it('needs the box ticked', () => {
    expect(validateWaiverSignature({ ...valid, agreed: false })).toEqual({ agreed: 'required' });
  });

  it('treats a name of only spaces as missing', () => {
    expect(validateWaiverSignature({ ...valid, signedName: '   ' })).toEqual({ signedName: 'required' });
  });

  it('accepts a name at the limit and refuses one character more', () => {
    expect(SIGNED_NAME_MAX_LENGTH).toBe(150);
    expect(validateWaiverSignature({ ...valid, signedName: 'a'.repeat(150) })).toEqual({});
    expect(validateWaiverSignature({ ...valid, signedName: 'a'.repeat(151) })).toEqual({
      signedName: 'tooLong',
    });
  });

  it('counts the limit after trimming spaces', () => {
    expect(validateWaiverSignature({ ...valid, signedName: ` ${'a'.repeat(150)} ` })).toEqual({});
  });
});

describe('toSignWaiverRequest', () => {
  it('signs the version shown, with the trimmed name', () => {
    expect(toSignWaiverRequest(waiver, { agreed: true, signedName: '  Maria Garcia ' }, 'en')).toEqual({
      waiverId: 3,
      waiverVersionId: 32,
      signedName: 'Maria Garcia',
      agreed: true,
      language: 'en',
    });
  });

  it.each([
    ['fr', 'fr'],
    ['fr-CA', 'fr'],
    ['en', 'en'],
    ['en-CA', 'en'],
  ])('records the language the waiver was read in (%s → %s)', (language, expected) => {
    expect(toSignWaiverRequest(waiver, valid, language).language).toBe(expected);
  });
});
