import type { RecurrenceUnit } from '@/prisma/generated/client';

/**
 * Gets the first day of the calendar cycle containing a date, in UTC.
 *
 * @param period - The length of a cycle.
 * @param date - A moment within the wanted cycle.
 * @returns Midnight UTC of the cycle's first day; weeks start on Monday.
 */
export function getCycleStart(period: RecurrenceUnit, date: Date): Date {
  const first = new Date(date.toISOString().slice(0, 10));
  if (period === 'WEEK') first.setUTCDate(first.getUTCDate() - ((first.getUTCDay() + 6) % 7));
  if (period === 'MONTH') first.setUTCDate(1);
  if (period === 'YEAR') first.setUTCMonth(0, 1);
  return first;
}
