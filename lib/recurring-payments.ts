import type { RecurringPayment } from '@/prisma/generated/client';

/**
 * Finds the next date of a schedule, counted from its start date in UTC.
 *
 * @param schedule - The start date, and how often it repeats.
 * @param after - The date the result has to be later than.
 * @returns The first scheduled date later than `after`, months clamped to their last day.
 */
export function getNextDueDate(
  { startDate, interval, unit }: Pick<RecurringPayment, 'startDate' | 'interval' | 'unit'>,
  after: Date,
) {
  if (startDate > after) return startDate;

  if (unit === 'DAY' || unit === 'WEEK') {
    const step = interval * (unit === 'WEEK' ? 7 : 1) * 86_400_000;
    const count = Math.floor((after.getTime() - startDate.getTime()) / step) + 1;
    return new Date(startDate.getTime() + count * step);
  }

  const months = interval * (unit === 'YEAR' ? 12 : 1);
  const elapsed =
    (after.getUTCFullYear() - startDate.getUTCFullYear()) * 12 + after.getUTCMonth() - startDate.getUTCMonth();
  const addMonths = (count: number) => {
    const month = startDate.getUTCMonth() + count * months;
    const lastDay = new Date(Date.UTC(startDate.getUTCFullYear(), month + 1, 0)).getUTCDate();
    return new Date(Date.UTC(startDate.getUTCFullYear(), month, Math.min(startDate.getUTCDate(), lastDay)));
  };

  const count = Math.floor(elapsed / months);
  const date = addMonths(count);
  return date > after ? date : addMonths(count + 1);
}
