/**
 * Builds the date helpers for one seeding run, so "today" is never stale on a running server.
 *
 * @returns Today as a UTC calendar day, and helpers for days relative to it.
 */
export function seedDates() {
  const today = new Date(new Date().toISOString().slice(0, 10));

  const dayOfMonth = (monthsAgo: number, day: number) =>
    new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth() - monthsAgo, day));

  // Days still ahead in the current month are pulled back to today, so this month is never empty.
  const onOrBeforeToday = (monthsAgo: number, day: number) =>
    new Date(Math.min(dayOfMonth(monthsAgo, day).getTime(), today.getTime()));

  return { today, dayOfMonth, onOrBeforeToday };
}

export type SeedDates = ReturnType<typeof seedDates>;
