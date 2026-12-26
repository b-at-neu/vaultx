/** Displays a date or a `YYYY-MM` month in UTC, with the parts chosen by the `Intl.DateTimeFormat` options. */
export function FormattedDate({ date, ...options }: Intl.DateTimeFormatOptions & { date: Date | string }) {
  return <>{new Intl.DateTimeFormat('en-US', { ...options, timeZone: 'UTC' }).format(new Date(date))}</>;
}
