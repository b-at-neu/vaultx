import { type ClassValue, clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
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
