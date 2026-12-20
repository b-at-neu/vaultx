import 'server-only';

import { type ErrorType } from '@/lib/toast';

const FRANKFURTER_URL = 'https://api.frankfurter.dev/v1';

/**
 * Looks up the rate for a currency pair on a date, using the closest earlier date with a rate.
 * @param from - Base currency code
 * @param to - Target currency code
 * @param date - Day to look up (YYYY-MM-DD)
 * @returns The Frankfurter response (date and rates by currency), or an error
 */
export async function getRate(
  from: string,
  to: string,
  date: string,
): Promise<{ date: string; rates: Record<string, number> } | ErrorType> {
  try {
    const res = await fetch(
      `${FRANKFURTER_URL}/${date}?base=${from}&symbols=${to}`,
      {
        cache: 'force-cache',
        next: {
          revalidate:
            date < new Date().toISOString().slice(0, 10) ? false : 3600,
        },
      },
    );
    if (res.ok) return await res.json();
  } catch {}
  return { error: `Could not load the ${from} to ${to} rate for ${date}` };
}

/**
 * Looks up the daily rates for a currency pair over a date range.
 * @param from - Base currency code
 * @param to - Target currency code
 * @param start - First day (YYYY-MM-DD)
 * @param end - Last day (YYYY-MM-DD)
 * @returns The Frankfurter response (rates by date, then currency), or an error
 */
export async function getRateRange(
  from: string,
  to: string,
  start: string,
  end: string,
): Promise<{ rates: Record<string, Record<string, number>> } | ErrorType> {
  try {
    const res = await fetch(
      `${FRANKFURTER_URL}/${start}..${end}?base=${from}&symbols=${to}`,
      {
        cache: 'force-cache',
        next: {
          revalidate:
            end < new Date().toISOString().slice(0, 10) ? false : 3600,
        },
      },
    );
    if (res.ok) return await res.json();
  } catch {}
  return {
    error: `Could not load the ${from} to ${to} rates for ${start} to ${end}`,
  };
}
