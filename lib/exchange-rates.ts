import 'server-only';

const API = 'https://api.frankfurter.dev/v1';
const LEAD_IN_DAYS = 7;
const UNAVAILABLE = { ok: false, reason: 'unavailable' } as const;

type Failure =
  | { ok: false; reason: 'unsupported-currency'; currencies: string[] }
  | typeof UNAVAILABLE;
export type RateResult = { ok: true; rate: number; date: string } | Failure;
export type RangeResult = { ok: true; rates: Record<string, number> } | Failure;

type Rates = Record<string, number>;

const today = () => new Date().toISOString().slice(0, 10);

function shift(date: string, days: number): string {
  const result = new Date(`${date}T00:00:00Z`);
  result.setUTCDate(result.getUTCDate() + days);
  return result.toISOString().slice(0, 10);
}

async function get<T>(path: string, revalidate: number | false) {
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
  return null;
}

async function unsupported(codes: string[]): Promise<Failure | null> {
  const known = await get<Record<string, string>>('/currencies', 86400);
  if (!known) return UNAVAILABLE;
  const missing = codes.filter((code) => !(code in known));
  return missing.length
    ? { ok: false, reason: 'unsupported-currency', currencies: missing }
    : null;
}

export async function getRate(
  from: string,
  to: string,
  date: string,
): Promise<RateResult> {
  const [base, target] = [from, to].map((c) => c.trim().toUpperCase());
  if (base === target) return { ok: true, rate: 1, date };
  const failure = await unsupported([base, target]);
  if (failure) return failure;

  const day = date > today() ? today() : date;
  const body = await get<{ date: string; rates: Rates }>(
    `/${day}?base=${base}&symbols=${target}`,
    day < today() ? false : 3600,
  );
  const rate = body?.rates?.[target];
  return body && rate ? { ok: true, rate, date: body.date } : UNAVAILABLE;
}

export async function getRates(
  from: string,
  to: string,
  start: string,
  end: string,
): Promise<RangeResult> {
  const [base, target] = [from, to].map((c) => c.trim().toUpperCase());
  const lastDay = end > today() ? today() : end;
  const months: Promise<{ rates: Record<string, Rates> } | null>[] = [];

  if (base !== target) {
    const failure = await unsupported([base, target]);
    if (failure) return failure;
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
  if (responses.some((response) => !response?.rates)) return UNAVAILABLE;
  const known = Object.assign({}, ...responses.map((r) => r?.rates));

  const rates: Rates = {};
  let carried = base === target ? 1 : undefined;
  for (let day = shift(start, -LEAD_IN_DAYS); day <= lastDay;) {
    carried = known[day]?.[target] ?? carried;
    if (day >= start && carried !== undefined) rates[day] = carried;
    day = shift(day, 1);
  }
  return { ok: true, rates };
}
