import { FormattedDate } from '@/components/features/formatted-date';

/** A day and month, with the year only when it isn't the current one. */
export function ShortDate({ date }: { date: Date }) {
  return (
    <FormattedDate
      date={date}
      month="short"
      day="numeric"
      year={date.getUTCFullYear() === new Date().getUTCFullYear() ? undefined : 'numeric'}
    />
  );
}
