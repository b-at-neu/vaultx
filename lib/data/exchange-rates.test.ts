import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { getRate, getRates } from './exchange-rates';

vi.mock('server-only', () => ({}));

const BASE_URL = 'https://api.frankfurter.dev/v1';
const CURRENCIES = { EUR: 'Euro', GBP: 'Pound', USD: 'Dollar' };
const UNAVAILABLE = { ok: false, reason: 'unavailable' };

const fetchMock = vi.fn();

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status });
}

function mockRoutes(routes: Record<string, Response>): void {
  fetchMock.mockImplementation(async (url: string) => {
    const path = url.replace(BASE_URL, '');
    if (path === '/currencies') return json(CURRENCIES);
    return routes[path]?.clone() ?? json({}, 404);
  });
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date('2024-06-15T12:00:00Z'));
  vi.stubGlobal('fetch', fetchMock);
  vi.spyOn(console, 'error').mockImplementation(() => {});
});

afterEach(() => {
  fetchMock.mockReset();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  vi.useRealTimers();
});

describe('getRate', () => {
  it('returns the earlier ECB date for a weekend and caches the past', async () => {
    const path = '/2024-03-30?base=USD&symbols=EUR';
    mockRoutes({ [path]: json({ date: '2024-03-28', rates: { EUR: 0.93 } }) });
    expect(await getRate(' usd ', 'eur', '2024-03-30')).toEqual({
      ok: true,
      rate: 0.93,
      date: '2024-03-28',
    });
    expect(fetchMock).toHaveBeenLastCalledWith(`${BASE_URL}${path}`, {
      cache: 'force-cache',
      next: { revalidate: false },
    });
  });

  it('reports unsupported currencies', async () => {
    mockRoutes({});
    expect(await getRate('USD', 'XOF', '2024-03-28')).toEqual({
      ok: false,
      reason: 'unsupported-currency',
      currencies: ['XOF'],
    });
  });

  it('returns unavailable on a failed response', async () => {
    mockRoutes({ '/2024-03-28?base=USD&symbols=EUR': json({}, 503) });
    expect(await getRate('USD', 'EUR', '2024-03-28')).toEqual(UNAVAILABLE);
  });
});

describe('getRates', () => {
  it('fetches months with a lead-in and carries rates over gaps', async () => {
    mockRoutes({
      '/2024-02-23..2024-03-31?base=GBP&symbols=USD': json({
        rates: { '2024-03-28': { USD: 1.29 } },
      }),
      '/2024-03-25..2024-04-30?base=GBP&symbols=USD': json({
        rates: { '2024-04-02': { USD: 1.25 } },
      }),
    });
    expect(await getRates('GBP', 'USD', '2024-03-30', '2024-04-02')).toEqual({
      ok: true,
      rates: {
        '2024-03-30': 1.29,
        '2024-03-31': 1.29,
        '2024-04-01': 1.29,
        '2024-04-02': 1.25,
      },
    });
  });

  it('returns unavailable when any month fails', async () => {
    mockRoutes({});
    expect(await getRates('GBP', 'USD', '2024-04-30', '2024-05-02')).toEqual(
      UNAVAILABLE,
    );
  });
});
