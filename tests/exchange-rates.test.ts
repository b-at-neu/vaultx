import { expect, it, vi } from 'vitest';

import { getRate, getRates } from '@/lib/exchange-rates';

vi.mock('server-only', () => ({}));

const routes: Record<string, unknown> = {
  '/currencies': { GBP: 'Pound', USD: 'Dollar' },
  '/2024-03-30?base=GBP&symbols=USD': {
    date: '2024-03-28',
    rates: { USD: 1.3 },
  },
  '/2024-02-23..2024-03-31?base=GBP&symbols=USD': {
    rates: { '2024-03-28': { USD: 1.3 } },
  },
};
vi.stubGlobal('fetch', async (url: string) => {
  const body = routes[url.replace('https://api.frankfurter.dev/v1', '')];
  return new Response(JSON.stringify(body), { status: body ? 200 : 503 });
});

it('falls back to earlier dates and reports failures', async () => {
  expect(await getRate('gbp', 'USD', '2024-03-30')).toEqual({
    rate: 1.3,
    date: '2024-03-28',
  });
  expect(await getRate('GBP', 'XOF', '2024-03-28')).toEqual({
    error: 'Unsupported currency: XOF',
  });
  expect(await getRate('GBP', 'USD', '2024-01-02')).toMatchObject({
    error: expect.any(String),
  });
  const rates = await getRates('GBP', 'USD', '2024-03-31', '2024-03-31');
  expect(rates).toEqual({ rates: { '2024-03-31': 1.3 } });
});
