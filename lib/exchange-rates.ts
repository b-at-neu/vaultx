import 'server-only';

import { type ErrorType, isErrorType } from '@/lib/toast';

const API = 'https://api.frankfurter.dev/v1';
const LEAD_IN_DAYS = 7;

const today = () => new Date().toISOString().slice(0, 10);

function shift(date: string, days: number): string {
  const result = new Date(`${date}T00:00:00Z`);
  result.setUTCDate(result.getUTCDate() + days);
  return result.toISOString().slice(0, 10);
}

async function get<T>(
  path: string,
  revalidate: number | false,
): Promise<T | ErrorType> {
  try {
    const res = await fetch(`${API}${path}`, {
      cache: 'force-cache',
      next: { revalidate },
    });
    if (res.ok) return (await res.json()) as T;
    console.error(`Frankfurter responded ${res.status} for ${path}`);
  } catch {
    console.error(`Frankfurter request failed for ${path}`);
  }
  return { error: 'Exchange rates are unavailable. Please try again later.' };
}

/**
 * Looks up the rate for a currency pair on a date, using the closest earlier date with a rate.
 * @param from - Base currency code
 * @param to - Target currency code
 * @param date - Day to look up (YYYY-MM-DD)
 * @returns The rate and the date it applies to, or an error
 */
export async function getRate(
  from: string,
  to: string,
  date: string,
): Promise<{ rate: number; date: string } | ErrorType> {
  const [base, target] = [from, to].map((c) => c.trim().toUpperCase());
  if (base === target) return { rate: 1, date };

  const known = await get<Record<string, string>>('/currencies', 86400);
  if (isErrorType(known)) return known;
  const missing = [base, target].filter((code) => !(code in known));
  if (missing.length)
    return { error: `Unsupported currency: ${missing.join(', ')}` };

  const day = date > today() ? today() : date;
  const body = await get<{ date: string; rates: Record<string, number> }>(
    `/${day}?base=${base}&symbols=${target}`,
    day < today() ? false : 3600,
  );
  if (isErrorType(body)) return body;
  return { rate: body.rates[target], date: body.date };
}

/**
 * Looks up the daily rates for a currency pair, carrying weekends and holidays forward.
 * @param from - Base currency code
 * @param to - Target currency code
 * @param start - First day (YYYY-MM-DD)
 * @param end - Last day (YYYY-MM-DD)
 * @returns A rate for every day from start to end, or an error
 */
export async function getRates(
  from: string,
  to: string,
  start: string,
  end: string,
): Promise<{ rates: Record<string, number> } | ErrorType> {
  const [base, target] = [from, to].map((c) => c.trim().toUpperCase());
  const lastDay = end > today() ? today() : end;
  const months: Promise<
    { rates: Record<string, Record<string, number>> } | ErrorType
  >[] = [];

  if (base !== target) {
    const known = await get<Record<string, string>>('/currencies', 86400);
    if (isErrorType(known)) return known;
    const missing = [base, target].filter((code) => !(code in known));
    if (missing.length)
      return { error: `Unsupported currency: ${missing.join(', ')}` };

    for (
      let m = new Date(`${start.slice(0, 8)}01T00:00:00Z`);
      m.toISOString().slice(0, 10) <= lastDay;
      m.setUTCMonth(m.getUTCMonth() + 1)
    ) {
      const first = m.toISOString().slice(0, 10);
      const last = new Date(
        Date.UTC(m.getUTCFullYear(), m.getUTCMonth() + 1, 0),
      )
        .toISOString()
        .slice(0, 10);
      months.push(
        get(
          `/${shift(first, -LEAD_IN_DAYS)}..${last}?base=${base}&symbols=${target}`,
          last < today() ? false : 3600,
        ),
      );
    }
  }

  const responses = await Promise.all(months);
  const failed = responses.find(isErrorType);
  if (failed) return failed;
  const known = Object.assign(
    {},
    ...responses.map((r) => (isErrorType(r) ? {} : r.rates)),
  );

  const rates: Record<string, number> = {};
  let carried = base === target ? 1 : undefined;
  for (let day = shift(start, -LEAD_IN_DAYS); day <= lastDay;) {
    carried = known[day]?.[target] ?? carried;
    if (day >= start && carried !== undefined) rates[day] = carried;
    day = shift(day, 1);
  }
  return { rates };
}
