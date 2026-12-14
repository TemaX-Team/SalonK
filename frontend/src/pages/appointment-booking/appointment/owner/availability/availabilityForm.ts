import type { NewBlockedPeriod } from './availabilityApi';

/** Same limits as CreateBlockedPeriodDTO on the server. */
export const REASON_MAX_LENGTH = 500;
export const MAX_DAYS = 366;

export const SALON_TIME_ZONE = 'America/Toronto';

export interface AvailabilityFormValues {
  startDate: string;
  endDate: string;
  reason: string;
}

export const EMPTY_AVAILABILITY_FORM: AvailabilityFormValues = {
  startDate: '',
  endDate: '',
  reason: '',
};

export type AvailabilityFormField = keyof AvailabilityFormValues;

export type AvailabilityFormError =
  | 'required'
  | 'notFuture'
  | 'invalidDate'
  | 'beforeStart'
  | 'rangeTooLong'
  | 'tooLong';

export type AvailabilityFormErrors = Partial<Record<AvailabilityFormField, AvailabilityFormError>>;

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

/** Today's date in the salon's time zone, as YYYY-MM-DD. */
export function salonToday(now: Date = new Date()): string {
  // en-CA formats dates as YYYY-MM-DD.
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: SALON_TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now);
}

function toUtcDay(isoDate: string): number {
  const [year, month, day] = isoDate.split('-').map(Number);
  return Date.UTC(year, month - 1, day) / 86_400_000;
}

function isRealDate(isoDate: string): boolean {
  if (!ISO_DATE.test(isoDate)) return false;
  const [year, month, day] = isoDate.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}

/** YYYY-MM-DD plus some days. */
export function addDays(isoDate: string, days: number): string {
  return new Date((toUtcDay(isoDate) + days) * 86_400_000).toISOString().slice(0, 10);
}

/** Checks the form like the server does; today counts as the past (AC: future dates). */
export function validateAvailabilityForm(
  values: AvailabilityFormValues,
  today: string,
): AvailabilityFormErrors {
  const errors: AvailabilityFormErrors = {};
  const start = values.startDate.trim();
  const end = values.endDate.trim();

  if (!start) {
    errors.startDate = 'required';
  } else if (!isRealDate(start)) {
    errors.startDate = 'invalidDate';
  } else if (start <= today) {
    errors.startDate = 'notFuture';
  }

  if (end) {
    if (!isRealDate(end)) {
      errors.endDate = 'invalidDate';
    } else if (!errors.startDate) {
      if (end < start) {
        errors.endDate = 'beforeStart';
      } else if (toUtcDay(end) - toUtcDay(start) + 1 > MAX_DAYS) {
        errors.endDate = 'rangeTooLong';
      }
    }
  }

  if (values.reason.trim().length > REASON_MAX_LENGTH) {
    errors.reason = 'tooLong';
  }

  return errors;
}

/** The request for valid form values. An end date equal to the start date is sent as none. */
export function toNewBlockedPeriod(
  values: AvailabilityFormValues,
  confirmOverlap = false,
): NewBlockedPeriod {
  const startDate = values.startDate.trim();
  const endDate = values.endDate.trim();
  const reason = values.reason.trim();

  return {
    startDate,
    endDate: endDate && endDate !== startDate ? endDate : null,
    reason: reason || null,
    confirmOverlap,
  };
}
