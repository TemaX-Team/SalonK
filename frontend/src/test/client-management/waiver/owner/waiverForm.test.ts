import { describe, expect, it } from 'vitest';
import {
  BODY_MAX_LENGTH,
  EMPTY_WAIVER_FORM,
  fromWaiver,
  isSameAsWaiver,
  TITLE_MAX_LENGTH,
  toNewWaiver,
  validateWaiverForm,
  type WaiverFormValues,
} from '@/pages/client-management/waiver/owner/waiverForm';
import type { Waiver } from '@/pages/client-management/waiver/waiversApi';

// The owner's waiver form follows the same rules as the API (CreateWaiverDTO).

const valid: WaiverFormValues = {
  titleFr: 'Extensions de cils',
  titleEn: 'Eyelash extensions',
  bodyFr: 'Je comprends les risques.',
  bodyEn: 'I understand the risks.',
};

const waiver: Waiver = {
  waiverId: 3,
  active: true,
  versionNumber: 2,
  ...valid,
  createdAt: '2026-12-01T12:00:00Z',
  updatedAt: '2026-12-10T12:00:00Z',
};

describe('validateWaiverForm', () => {
  it('accepts a complete waiver', () => {
    expect(validateWaiverForm(valid)).toEqual({});
  });

  it('needs every title and text, in French and English', () => {
    expect(validateWaiverForm(EMPTY_WAIVER_FORM)).toEqual({
      titleFr: 'required',
      titleEn: 'required',
      bodyFr: 'required',
      bodyEn: 'required',
    });
    expect(validateWaiverForm({ ...valid, titleFr: '   ', bodyEn: '\n ' })).toEqual({
      titleFr: 'required',
      bodyEn: 'required',
    });
  });

  it('limits titles to 150 characters and texts to 20000', () => {
    expect(TITLE_MAX_LENGTH).toBe(150);
    expect(BODY_MAX_LENGTH).toBe(20000);
    expect(
      validateWaiverForm({
        titleFr: 'a'.repeat(151),
        titleEn: 'a'.repeat(150),
        bodyFr: 'a'.repeat(20001),
        bodyEn: 'a'.repeat(20000),
      })
    ).toEqual({ titleFr: 'tooLong', bodyFr: 'tooLong' });
  });
});

describe('toNewWaiver', () => {
  it('trims the titles and texts', () => {
    expect(
      toNewWaiver({ titleFr: ' Cils ', titleEn: 'Lashes ', bodyFr: '  Texte\n', bodyEn: ' Text' })
    ).toEqual({ titleFr: 'Cils', titleEn: 'Lashes', bodyFr: 'Texte', bodyEn: 'Text' });
  });
});

describe('editing', () => {
  it('starts an edit from the current version', () => {
    expect(fromWaiver(waiver)).toEqual(valid);
  });

  it('knows when nothing was changed, ignoring spaces around the text', () => {
    expect(isSameAsWaiver(valid, waiver)).toBe(true);
    expect(isSameAsWaiver({ ...valid, bodyFr: ' Je comprends les risques. \n' }, waiver)).toBe(true);
    expect(isSameAsWaiver({ ...valid, bodyEn: 'I understand every risk.' }, waiver)).toBe(false);
    expect(isSameAsWaiver({ ...valid, titleFr: 'Cils' }, waiver)).toBe(false);
  });
});
