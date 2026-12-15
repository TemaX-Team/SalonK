import { describe, expect, it } from 'vitest';
import {
  addDays,
  EMPTY_AVAILABILITY_FORM,
  REASON_MAX_LENGTH,
  salonToday,
  toNewBlockedPeriod,
  validateAvailabilityForm,
} from '@/pages/appointment-booking/appointment/owner/availability/availabilityForm';

// SLK-34: the owner's blocked-dates form is checked like the server does (AC1, AC6).

const today = '2026-12-14';

function form(startDate: string, endDate = '', reason = '') {
  return { ...EMPTY_AVAILABILITY_FORM, startDate, endDate, reason };
}

describe('availabilityForm', () => {
  it('accepts a single future date and a future range', () => {
    expect(validateAvailabilityForm(form('2026-12-15'), today)).toEqual({});
    expect(validateAvailabilityForm(form('2026-12-20', '2026-12-24', 'Vacances'), today)).toEqual({});
  });

  it('needs a start date', () => {
    expect(validateAvailabilityForm(form(''), today)).toEqual({ startDate: 'required' });
  });

  it('refuses today and past dates', () => {
    expect(validateAvailabilityForm(form(today), today)).toEqual({ startDate: 'notFuture' });
    expect(validateAvailabilityForm(form('2026-11-30'), today)).toEqual({ startDate: 'notFuture' });
  });

  it('refuses dates that do not exist', () => {
    expect(validateAvailabilityForm(form('2027-02-30'), today)).toEqual({ startDate: 'invalidDate' });
    expect(validateAvailabilityForm(form('2027-02-01', 'demain'), today)).toEqual({ endDate: 'invalidDate' });
  });

  it('refuses an end date before the start date', () => {
    expect(validateAvailabilityForm(form('2026-12-20', '2026-12-18'), today)).toEqual({
      endDate: 'beforeStart',
    });
  });

  it('allows at most 366 days', () => {
    expect(validateAvailabilityForm(form('2027-01-01', addDays('2027-01-01', 365)), today)).toEqual({});
    expect(validateAvailabilityForm(form('2027-01-01', addDays('2027-01-01', 366)), today)).toEqual({
      endDate: 'rangeTooLong',
    });
  });

  it('limits the reason to 500 characters', () => {
    expect(
      validateAvailabilityForm(form('2026-12-20', '', 'a'.repeat(REASON_MAX_LENGTH + 1)), today)
    ).toEqual({ reason: 'tooLong' });
  });

  it('builds the request: trimmed, one day sends no end date, blank reason is none', () => {
    expect(toNewBlockedPeriod(form('2026-12-20', '2026-12-20', '   '))).toEqual({
      startDate: '2026-12-20',
      endDate: null,
      reason: null,
      confirmOverlap: false,
    });
    expect(toNewBlockedPeriod(form('2026-12-20', '2026-12-24', ' Vacances '), true)).toEqual({
      startDate: '2026-12-20',
      endDate: '2026-12-24',
      reason: 'Vacances',
      confirmOverlap: true,
    });
  });

  it('uses the salon time zone for today', () => {
    // 2 a.m. UTC on Dec 15 is still Dec 14 in Montréal.
    expect(salonToday(new Date('2026-12-15T02:00:00Z'))).toBe('2026-12-14');
    expect(salonToday(new Date('2026-12-15T06:00:00Z'))).toBe('2026-12-15');
  });

  it('adds days across months and years', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2028-02-28', 1)).toBe('2028-02-29');
  });
});
