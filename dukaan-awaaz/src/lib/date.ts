/**
 * Business timezone and date utilities locked to Asia/Kolkata (IST, UTC+05:30).
 *
 * Note for Next.js `cacheComponents`: Server Components must read request context
 * (`cookies()`, `headers()`, or `connection()`) inside a `<Suspense>` boundary
 * before invoking functions that default to `new Date()`.
 */

export const BUSINESS_TIMEZONE = 'Asia/Kolkata' as const;
const IST_OFFSET_SUFFIX = '+05:30';

const kolkataYmdFormatter = new Intl.DateTimeFormat('en-CA', {
  timeZone: BUSINESS_TIMEZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

function toValidDate(input: Date | string): Date | null {
  const date = input instanceof Date ? input : new Date(input);
  return Number.isNaN(date.getTime()) ? null : date;
}

/**
 * Returns the calendar date (`YYYY-MM-DD`) in `Asia/Kolkata`.
 */
export function getKolkataDateString(date: Date = new Date()): string {
  return kolkataYmdFormatter.format(date);
}

/**
 * Returns a `YYYY-MM-DD` string offset by `days` days from `from` in `Asia/Kolkata`.
 */
export function getKolkataDateOffsetString(
  days: number,
  from: Date = new Date(),
): string {
  const baseYmd = getKolkataDateString(from);
  const baseMidnightUtc = new Date(`${baseYmd}T00:00:00.000Z`);
  baseMidnightUtc.setUTCDate(baseMidnightUtc.getUTCDate() + days);
  return baseMidnightUtc.toISOString().slice(0, 10);
}

/**
 * Converts an `Asia/Kolkata` calendar date (`YYYY-MM-DD`) into UTC ISO start/end
 * timestamps covering the full IST day (`00:00:00.000+05:30` .. `23:59:59.999+05:30`).
 */
export function getKolkataDayRange(dateString?: string): {
  date: string;
  startIso: string;
  endIso: string;
} {
  const targetDate =
    dateString && /^\d{4}-\d{2}-\d{2}$/.test(dateString)
      ? dateString
      : getKolkataDateString();

  const start = new Date(`${targetDate}T00:00:00.000${IST_OFFSET_SUFFIX}`);
  const end = new Date(`${targetDate}T23:59:59.999${IST_OFFSET_SUFFIX}`);

  return {
    date: targetDate,
    startIso: start.toISOString(),
    endIso: end.toISOString(),
  };
}

/**
 * Formats a date or timestamp for display in `Asia/Kolkata`.
 */
export function formatKolkataDate(
  input: Date | string,
  locale: 'en-IN' | 'ta-IN' = 'en-IN',
): string {
  const date = toValidDate(input);
  if (!date) return '';

  return new Intl.DateTimeFormat(locale, {
    timeZone: BUSINESS_TIMEZONE,
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(date);
}

/**
 * Formats a date + time for display in `Asia/Kolkata`.
 */
export function formatKolkataDateTime(
  input: Date | string,
  locale: 'en-IN' | 'ta-IN' = 'en-IN',
): string {
  const date = toValidDate(input);
  if (!date) return '';

  return new Intl.DateTimeFormat(locale, {
    timeZone: BUSINESS_TIMEZONE,
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  }).format(date);
}

