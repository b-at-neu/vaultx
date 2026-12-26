import { type ClassValue, clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

import type { RecurrenceUnit } from '@/prisma/generated/client';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/**
 * Names the UTC day, month or year of a date, leaving out the year when it is the current one.
 *
 * @param date - The date to name.
 * @param unit - How precise the name is; a week is named by its date.
 * @returns A label such as `Nov 1`, `Nov 2025` or `2026`.
 */
export function formatDate(date: Date, unit: RecurrenceUnit) {
  if (unit === 'YEAR') return String(date.getUTCFullYear());
  return date.toLocaleDateString('en-US', {
    timeZone: 'UTC',
    month: 'short',
    day: unit === 'MONTH' ? undefined : 'numeric',
    year: date.getUTCFullYear() === new Date().getUTCFullYear() ? undefined : 'numeric',
  });
}

/**
 * Turns a month into a UTC date range, for filtering plain date columns.
 *
 * @param month - The month as `YYYY-MM`.
 * @returns A date filter from the first of the month up to, not including, the next.
 */
export function monthRange(month: string) {
  const start = new Date(`${month}-01`);
  const end = new Date(start);
  end.setUTCMonth(end.getUTCMonth() + 1);
  return { gte: start, lt: end };
}
