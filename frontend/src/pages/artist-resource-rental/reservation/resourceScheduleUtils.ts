
const TIME_ZONE = 'America/Toronto';

const dateFormatter = new Intl.DateTimeFormat('en-CA', {
  timeZone: TIME_ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});

function dateParts(value: Date) {
  const parts = dateFormatter.formatToParts(value);
  const get = (type: string) =>
    Number(parts.find((part) => part.type === type)?.value);

  return {
    year: get('year'),
    month: get('month'),
    day: get('day'),
    hour: get('hour'),
    minute: get('minute'),
  };
}

export function localDate(value: Date): string {
  const { year, month, day } = dateParts(value);

  return (
    `${year}-` +
    `${String(month).padStart(2, '0')}-` +
    `${String(day).padStart(2, '0')}`
  );
}

export function today(): string {
  return localDate(new Date());
}

export function addDays(date: string, days: number): string {
  const value = new Date(`${date}T12:00:00Z`);
  value.setUTCDate(value.getUTCDate() + days);
  return value.toISOString().slice(0, 10);
}

export function weekStart(date: string): string {
  const day = new Date(`${date}T12:00:00Z`).getUTCDay();
  return addDays(date, -(day === 0 ? 6 : day - 1));
}

export function weekDays(date: string): string[] {
  const monday = weekStart(date);
  return Array.from({ length: 7 }, (_, i) => addDays(monday, i));
}

/**
 * Convert a Montréal wall-clock date and time to a UTC Date.
 * The offset is calculated for the selected date, including DST.
 */
export function toUtc(
  date: string,
  hour = 0,
  minute = 0,
): Date {
  const desired = Date.parse(
    `${date}T${String(hour).padStart(2, '0')}:` +
    `${String(minute).padStart(2, '0')}:00Z`,
  );

  let guess = desired;

  for (let attempt = 0; attempt < 3; attempt++) {
    const parts = dateParts(new Date(guess));

    const actual = Date.UTC(
      parts.year,
      parts.month - 1,
      parts.day,
      parts.hour,
      parts.minute,
    );

    guess += desired - actual;
  }

  return new Date(guess);
}

export function scheduleRange(
  date: string,
  view: 'day' | 'week',
) {
  const startDate = view === 'week' ? weekStart(date) : date;
  const endDate = addDays(startDate, view === 'week' ? 7 : 1);

  return {
    start: toUtc(startDate).toISOString(),
    end: toUtc(endDate).toISOString(),
  };
}

export function formatDate(
  date: string,
  locale: string,
): string {
  return new Intl.DateTimeFormat(locale, {
    timeZone: 'UTC',
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(new Date(`${date}T12:00:00Z`));
}

export function formatTime(
  iso: string,
  locale: string,
): string {
  return new Intl.DateTimeFormat(locale, {
    timeZone: TIME_ZONE,
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).format(new Date(iso));
}

export function occupancyPosition(
  startTime: string,
  endTime: string,
  date: string,
  startHour = 9,
  endHour = 18,
) {
  const visibleStart = toUtc(date, startHour).getTime();
  const visibleEnd = toUtc(date, endHour).getTime();

  const start = Math.max(
    Date.parse(startTime),
    visibleStart,
  );

  const end = Math.min(
    Date.parse(endTime),
    visibleEnd,
  );

  if (end <= start) return null;

  const duration = visibleEnd - visibleStart;

  return {
    top: `${((start - visibleStart) / duration) * 100}%`,
    height: `${((end - start) / duration) * 100}%`,
  };
}
