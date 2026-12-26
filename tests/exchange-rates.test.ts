import { expect, it, vi } from 'vitest';

import { convertCurrency, getRate, getRateRange } from '@/lib/exchange-rates';

vi.mock('server-only', () => ({}));

const routes: Record<string, unknown> = {
  '/2024-03-30?base=GBP&symbols=USD': { date: '2024-03-28', rates: { USD: 1.3 } },
  '/2024-03-25..2024-03-28?base=GBP&symbols=USD': { rates: { '2024-03-28': { USD: 1.3 } } },
  '/2024-03-28?base=JPY&symbols=USD': { date: '2024-03-28', rates: { USD: 0.0067 } },
};
vi.stubGlobal('fetch', async (url: string) => {
  const body = routes[url.replace('https://api.frankfurter.dev/v1', '')];
  return new Response(JSON.stringify(body), { status: body ? 200 : 404 });
});

it('returns the Frankfurter shape and reports failures', async () => {
  expect(await getRate('GBP', 'USD', '2024-03-30')).toEqual({ date: '2024-03-28', rates: { USD: 1.3 } });
  expect(await getRateRange('GBP', 'USD', '2024-03-25', '2024-03-28')).toEqual({
    rates: { '2024-03-28': { USD: 1.3 } },
  });
  expect(await getRate('GBP', 'XOF', '2024-03-28')).toMatchObject({ error: expect.any(String) });
});

it('converts minor units across currency digits and passes on failures', async () => {
  expect(await convertCurrency(1500, 'JPY', 'USD', '2024-03-28')).toBe(1005);
  expect(await convertCurrency(1500, 'GBP', 'GBP', '2024-03-28')).toBe(1500);
  expect(await convertCurrency(1500, 'GBP', 'XOF', '2024-03-28')).toMatchObject({ error: expect.any(String) });
});
