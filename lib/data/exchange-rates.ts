import 'server-only';

const FRANKFURTER_URL = 'https://api.frankfurter.dev/v1';
const FIRST_RATE_DATE = '1999-01-04';
const LEAD_IN_DAYS = 7;
const ISO_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

export type CurrencyCode = string;
export type IsoDate = string;

type RateFailure =
  | { ok: false; reason: 'unsupported-currency'; currencies: CurrencyCode[] }
  | { ok: false; reason: 'unavailable' };

export type RateResult =
  { ok: true; rate: number; date: IsoDate } | RateFailure;

export type RangeResult =
  { ok: true; rates: Record<IsoDate, number> } | RateFailure;

interface SingleRateResponse {
  date?: IsoDate;
  rates?: Record<CurrencyCode, number>;
}

interface RangeRateResponse {
  rates?: Record<IsoDate, Record<CurrencyCode, number>>;
}

const UNAVAILABLE = { ok: false, reason: 'unavailable' } as const;

function todayUtc(): IsoDate {
  return new Date().toISOString().slice(0, 10);
}

function assertIsoDate(date: IsoDate): void {
  if (
    !ISO_DATE_PATTERN.test(date) ||
    Number.isNaN(Date.parse(`${date}T00:00:00Z`)) ||
    new Date(`${date}T00:00:00Z`).toISOString().slice(0, 10) !== date
  )
    throw new TypeError(`Invalid ISO date: ${date}`);
}

function addDays(date: IsoDate, days: number): IsoDate {
  const result = new Date(`${date}T00:00:00Z`);
  result.setUTCDate(result.getUTCDate() + days);
  return result.toISOString().slice(0, 10);
}

function normalize(code: CurrencyCode): CurrencyCode {
  return code.trim().toUpperCase();
}

function cacheOptions(
  endDate: IsoDate,
): RequestInit & { next: { revalidate: number | false } } {
  return {
    cache: 'force-cache',
    next: { revalidate: endDate < todayUtc() ? false : 3600 },
  };
}

async function fetchJson<T>(
  path: string,
  options: RequestInit & { next: { revalidate: number | false } },
): Promise<T | null> {
  try {
    const response = await fetch(`${FRANKFURTER_URL}${path}`, options);
    if (response.ok) return (await response.json()) as T;
    if (response.status >= 500)
      console.error(`Frankfurter responded ${response.status} for ${path}`);
    return null;
  } catch {
    console.error(`Frankfurter request failed for ${path}`);
    return null;
  }
}

export async function getSupportedCurrencies(): Promise<Set<CurrencyCode> | null> {
  const body = await fetchJson<Record<CurrencyCode, string>>('/currencies', {
    next: { revalidate: 86400 },
  });
  return body ? new Set(Object.keys(body)) : null;
}

async function checkCurrencies(
  from: CurrencyCode,
  to: CurrencyCode,
): Promise<RateFailure | null> {
  const supported = await getSupportedCurrencies();
  if (!supported) return UNAVAILABLE;
  const missing = [from, to].filter((code) => !supported.has(code));
  if (missing.length > 0)
    return { ok: false, reason: 'unsupported-currency', currencies: missing };
  return null;
}

export async function getRate(
  from: CurrencyCode,
  to: CurrencyCode,
  date: IsoDate,
): Promise<RateResult> {
  assertIsoDate(date);
  const base = normalize(from);
  const target = normalize(to);
  if (base === target) return { ok: true, rate: 1, date };

  const failure = await checkCurrencies(base, target);
  if (failure) return failure;

  const requested = date > todayUtc() ? todayUtc() : date;
  if (requested < FIRST_RATE_DATE) return UNAVAILABLE;

  const body = await fetchJson<SingleRateResponse>(
    `/${requested}?base=${base}&symbols=${target}`,
    cacheOptions(requested),
  );
  const rate = body?.rates?.[target];
  if (!body?.date || typeof rate !== 'number' || !Number.isFinite(rate))
    return UNAVAILABLE;
  return { ok: true, rate, date: body.date };
}

function monthBounds(date: IsoDate): { first: IsoDate; last: IsoDate } {
  const first = `${date.slice(0, 8)}01`;
  const next = new Date(`${first}T00:00:00Z`);
  next.setUTCMonth(next.getUTCMonth() + 1);
  return { first, last: addDays(next.toISOString().slice(0, 10), -1) };
}

function listMonths(
  start: IsoDate,
  end: IsoDate,
): { first: IsoDate; last: IsoDate }[] {
  const months: { first: IsoDate; last: IsoDate }[] = [];
  let cursor = start;
  while (cursor <= end) {
    const bounds = monthBounds(cursor);
    months.push(bounds);
    cursor = addDays(bounds.last, 1);
  }
  return months;
}

export async function getRates(
  from: CurrencyCode,
  to: CurrencyCode,
  start: IsoDate,
  end: IsoDate,
): Promise<RangeResult> {
  assertIsoDate(start);
  assertIsoDate(end);
  if (start > end)
    throw new RangeError(`Range start ${start} is after end ${end}`);

  const base = normalize(from);
  const target = normalize(to);
  const lastDay = end > todayUtc() ? todayUtc() : end;
  const days: IsoDate[] = [];
  for (let day = start; day <= lastDay; day = addDays(day, 1)) days.push(day);

  if (base === target)
    return { ok: true, rates: Object.fromEntries(days.map((day) => [day, 1])) };

  const failure = await checkCurrencies(base, target);
  if (failure) return failure;

  const responses = await Promise.all(
    listMonths(start, lastDay).map(({ first, last }) =>
      fetchJson<RangeRateResponse>(
        `/${addDays(first, -LEAD_IN_DAYS)}..${last}?base=${base}&symbols=${target}`,
        cacheOptions(last),
      ),
    ),
  );
  if (responses.some((response) => !response?.rates)) return UNAVAILABLE;

  const known: Record<IsoDate, number> = {};
  for (const response of responses)
    for (const [day, rates] of Object.entries(response?.rates ?? {}))
      if (typeof rates[target] === 'number' && Number.isFinite(rates[target]))
        known[day] = rates[target];

  const knownDays = Object.keys(known).sort();
  const rates: Record<IsoDate, number> = {};
  let index = 0;
  let carried: number | undefined;
  for (const day of days) {
    while (index < knownDays.length && knownDays[index] <= day) {
      carried = known[knownDays[index]];
      index++;
    }
    if (carried !== undefined) rates[day] = carried;
  }
  return { ok: true, rates };
}
