/**
 * Currency and number formatting utilities for Indian Rupees (INR).
 */

export type FormatINROptions = {
  minimumFractionDigits?: number;
  maximumFractionDigits?: number;
};

/**
 * Formats a numeric amount in Indian Rupees using the `en-IN` locale
 * (Indian numbering system with lakhs/crores grouping).
 */
export function formatINR(
  amount: number,
  options: FormatINROptions = {},
): string {
  const { minimumFractionDigits = 0, maximumFractionDigits = 2 } = options;
  const normalized = Number.isFinite(amount) ? (Object.is(amount, -0) ? 0 : amount) : 0;

  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits,
    maximumFractionDigits,
  }).format(normalized);
}

/**
 * Formats an INR amount in compact Indian notation (e.g. for chart axes).
 */
export function formatINRCompact(amount: number): string {
  const normalized = Number.isFinite(amount) ? (Object.is(amount, -0) ? 0 : amount) : 0;

  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    notation: 'compact',
    maximumFractionDigits: 1,
  }).format(normalized);
}

/**
 * Formats a plain number using `en-IN` digit grouping without currency symbol.
 */
export function formatIndianNumber(
  value: number,
  maximumFractionDigits = 2,
): string {
  const normalized = Number.isFinite(value) ? (Object.is(value, -0) ? 0 : value) : 0;

  return new Intl.NumberFormat('en-IN', {
    maximumFractionDigits,
  }).format(normalized);
}

