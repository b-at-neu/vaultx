/**
 * Displays a date or a `YYYY-MM` month in UTC, in the chosen style.
 * `short` and `short-month` add the year only when it isn't the current one.
 */
export function FormattedDate({
  date,
  variant,
}: {
  date: Date | string;
  variant: 'short' | 'medium' | 'weekday' | 'month' | 'short-month' | 'long-month' | 'year';
}) {
  const otherYear = new Date(date).getUTCFullYear() === new Date().getUTCFullYear() ? undefined : ('numeric' as const);
  const options = (
    {
      short: { month: 'short', day: 'numeric', year: otherYear },
      medium: { month: 'short', day: 'numeric', year: 'numeric' },
      weekday: { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' },
      month: { month: 'short' },
      'short-month': { month: 'short', year: otherYear },
      'long-month': { month: 'long', year: 'numeric' },
      year: { year: 'numeric' },
    } satisfies Record<typeof variant, Intl.DateTimeFormatOptions>
  )[variant];

  return <>{new Intl.DateTimeFormat('en-US', { ...options, timeZone: 'UTC' }).format(new Date(date))}</>;
}
