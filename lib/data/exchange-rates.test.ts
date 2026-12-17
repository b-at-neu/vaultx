import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { getRate, getRates, getSupportedCurrencies } from './exchange-rates';

vi.mock('server-only', () => ({}));

const BASE_URL = 'https://api.frankfurter.dev/v1';
const CURRENCIES = { EUR: 'Euro', GBP: 'Pound', USD: 'Dollar' };

const fetchMock = vi.fn();

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status });
}

function mockRoutes(routes: Record<string, Response | Error>): void {
  fetchMock.mockImplementation(async (url: string) => {
    const path = url.replace(BASE_URL, '');
    const route =
      path === '/currencies' ? jsonResponse(CURRENCIES) : routes[path];
    if (route instanceof Error) throw route;
    if (!route) return jsonResponse({}, 404);
    return route.clone();
  });
}

function rateCalls(): string[] {
  return fetchMock.mock.calls
    .map(([url]) => (url as string).replace(BASE_URL, ''))
    .filter((path) => path !== '/currencies');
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

describe('getSupportedCurrencies', () => {
  it('returns the set of codes with a daily revalidate', async () => {
    mockRoutes({});
    const result = await getSupportedCurrencies();
    expect(result).toEqual(new Set(['EUR', 'GBP', 'USD']));
    expect(fetchMock).toHaveBeenCalledWith(`${BASE_URL}/currencies`, {
      next: { revalidate: 86400 },
    });
  });

  it('returns null on a non-2xx response', async () => {
    fetchMock.mockResolvedValue(jsonResponse({}, 500));
    expect(await getSupportedCurrencies()).toBeNull();
  });
});

describe('getRate', () => {
  it('returns 1 without fetching when currencies match', async () => {
    const result = await getRate('usd', 'USD', '2024-03-28');
    expect(result).toEqual({ ok: true, rate: 1, date: '2024-03-28' });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('reports unsupported currencies and never fetches a rate', async () => {
    mockRoutes({});
    const result = await getRate('USD', 'XOF', '2024-03-28');
    expect(result).toEqual({
      ok: false,
      reason: 'unsupported-currency',
      currencies: ['XOF'],
    });
    expect(rateCalls()).toEqual([]);
  });

  it('normalizes lowercase input', async () => {
    mockRoutes({
      '/2024-03-28?base=USD&symbols=EUR': jsonResponse({
        date: '2024-03-28',
        rates: { EUR: 0.92 },
      }),
    });
    const result = await getRate(' usd ', 'eur', '2024-03-28');
    expect(result).toEqual({ ok: true, rate: 0.92, date: '2024-03-28' });
  });

  it('returns the earlier ECB date for a weekend', async () => {
    mockRoutes({
      '/2024-03-30?base=USD&symbols=EUR': jsonResponse({
        date: '2024-03-28',
        rates: { EUR: 0.93 },
      }),
    });
    const result = await getRate('USD', 'EUR', '2024-03-30');
    expect(result).toEqual({ ok: true, rate: 0.93, date: '2024-03-28' });
  });

  it('caches past dates indefinitely', async () => {
    mockRoutes({
      '/2024-03-28?base=USD&symbols=EUR': jsonResponse({
        date: '2024-03-28',
        rates: { EUR: 0.92 },
      }),
    });
    await getRate('USD', 'EUR', '2024-03-28');
    expect(fetchMock).toHaveBeenLastCalledWith(
      `${BASE_URL}/2024-03-28?base=USD&symbols=EUR`,
      { cache: 'force-cache', next: { revalidate: false } },
    );
  });

  it('revalidates hourly for today and clamps future dates', async () => {
    mockRoutes({
      '/2024-06-15?base=USD&symbols=EUR': jsonResponse({
        date: '2024-06-14',
        rates: { EUR: 0.9 },
      }),
    });
    const result = await getRate('USD', 'EUR', '2024-07-01');
    expect(result).toEqual({ ok: true, rate: 0.9, date: '2024-06-14' });
    expect(fetchMock).toHaveBeenLastCalledWith(
      `${BASE_URL}/2024-06-15?base=USD&symbols=EUR`,
      { cache: 'force-cache', next: { revalidate: 3600 } },
    );
  });

  it('returns unavailable for a date before the data starts', async () => {
    mockRoutes({});
    expect(await getRate('USD', 'EUR', '1998-12-31')).toEqual({
      ok: false,
      reason: 'unavailable',
    });
    expect(rateCalls()).toEqual([]);
  });

  it('returns unavailable on a network error', async () => {
    mockRoutes({
      '/2024-03-28?base=USD&symbols=EUR': new Error('network down'),
    });
    expect(await getRate('USD', 'EUR', '2024-03-28')).toEqual({
      ok: false,
      reason: 'unavailable',
    });
  });

  it('returns unavailable on a 5xx response', async () => {
    mockRoutes({ '/2024-03-28?base=USD&symbols=EUR': jsonResponse({}, 503) });
    expect(await getRate('USD', 'EUR', '2024-03-28')).toEqual({
      ok: false,
      reason: 'unavailable',
    });
  });

  it('returns unavailable when the rate is missing', async () => {
    mockRoutes({
      '/2024-03-28?base=USD&symbols=EUR': jsonResponse({
        date: '2024-03-28',
        rates: {},
      }),
    });
    expect(await getRate('USD', 'EUR', '2024-03-28')).toEqual({
      ok: false,
      reason: 'unavailable',
    });
  });

  it('returns unavailable when the currency list fails', async () => {
    fetchMock.mockResolvedValue(jsonResponse({}, 500));
    expect(await getRate('USD', 'EUR', '2024-03-28')).toEqual({
      ok: false,
      reason: 'unavailable',
    });
  });

  it('throws on a malformed date', async () => {
    await expect(getRate('USD', 'EUR', '2024-3-28')).rejects.toThrow(TypeError);
    await expect(getRate('USD', 'EUR', '2024-02-31')).rejects.toThrow(
      TypeError,
    );
  });
});

describe('getRates', () => {
  it('returns 1 for every day when currencies match', async () => {
    const result = await getRates('EUR', 'eur', '2024-03-01', '2024-03-03');
    expect(result).toEqual({
      ok: true,
      rates: { '2024-03-01': 1, '2024-03-02': 1, '2024-03-03': 1 },
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('reports unsupported currencies', async () => {
    mockRoutes({});
    expect(await getRates('USD', 'XOF', '2024-03-01', '2024-03-03')).toEqual({
      ok: false,
      reason: 'unsupported-currency',
      currencies: ['XOF'],
    });
    expect(rateCalls()).toEqual([]);
  });

  it('fetches each month with a lead-in and carries rates over weekends', async () => {
    const routes: Record<string, Response> = {
      '/2024-02-23..2024-03-31?base=GBP&symbols=USD': jsonResponse({
        rates: { '2024-03-25': { USD: 1.26 }, '2024-03-28': { USD: 1.29 } },
      }),
      '/2024-03-25..2024-04-30?base=GBP&symbols=USD': jsonResponse({
        rates: { '2024-04-02': { USD: 1.25 }, '2024-04-03': { USD: 1.24 } },
      }),
    };
    mockRoutes(routes);

    const result = await getRates('GBP', 'USD', '2024-03-25', '2024-04-03');
    expect(rateCalls().sort()).toEqual(Object.keys(routes).sort());
    expect(result).toEqual({
      ok: true,
      rates: {
        '2024-03-25': 1.26,
        '2024-03-26': 1.26,
        '2024-03-27': 1.26,
        '2024-03-28': 1.29,
        '2024-03-29': 1.29,
        '2024-03-30': 1.29,
        '2024-03-31': 1.29,
        '2024-04-01': 1.29,
        '2024-04-02': 1.25,
        '2024-04-03': 1.24,
      },
    });
  });

  it('uses the lead-in for a Monday after a holiday', async () => {
    mockRoutes({
      '/2024-03-25..2024-04-30?base=GBP&symbols=USD': jsonResponse({
        rates: { '2024-03-28': { USD: 1.29 }, '2024-04-02': { USD: 1.25 } },
      }),
    });
    const result = await getRates('GBP', 'USD', '2024-04-01', '2024-04-02');
    expect(result).toEqual({
      ok: true,
      rates: { '2024-04-01': 1.29, '2024-04-02': 1.25 },
    });
  });

  it('throws when start is after end', async () => {
    await expect(
      getRates('GBP', 'USD', '2024-04-02', '2024-04-01'),
    ).rejects.toThrow(RangeError);
  });

  it('returns unavailable when any month fails', async () => {
    mockRoutes({
      '/2024-04-24..2024-05-31?base=GBP&symbols=USD': jsonResponse({}, 500),
      '/2024-03-25..2024-04-30?base=GBP&symbols=USD': jsonResponse({
        rates: { '2024-04-30': { USD: 1.25 } },
      }),
    });
    expect(await getRates('GBP', 'USD', '2024-04-30', '2024-05-02')).toEqual({
      ok: false,
      reason: 'unavailable',
    });
  });

  it('clamps the end to today and revalidates the current month hourly', async () => {
    mockRoutes({
      '/2024-05-25..2024-06-30?base=GBP&symbols=USD': jsonResponse({
        rates: { '2024-06-14': { USD: 1.27 } },
      }),
    });
    const result = await getRates('GBP', 'USD', '2024-06-14', '2024-06-30');
    expect(result).toEqual({
      ok: true,
      rates: { '2024-06-14': 1.27, '2024-06-15': 1.27 },
    });
    expect(fetchMock).toHaveBeenLastCalledWith(
      `${BASE_URL}/2024-05-25..2024-06-30?base=GBP&symbols=USD`,
      { cache: 'force-cache', next: { revalidate: 3600 } },
    );
  });
});
