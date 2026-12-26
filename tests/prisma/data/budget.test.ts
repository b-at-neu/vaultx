import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import { getBudgetHistory, listBudgets } from '@/prisma/data/budget';

const db = vi.hoisted(() => ({
  budget: { findMany: vi.fn(), findFirst: vi.fn() },
  transactionSplit: { findMany: vi.fn() },
}));
const convertCurrency = vi.hoisted(() => vi.fn());
vi.mock('server-only', () => ({}));
vi.mock('@/lib/db', () => ({ db }));
vi.mock('@/lib/exchange-rates', () => ({ convertCurrency }));

const budget = {
  id: 'b1',
  name: 'Food',
  period: 'MONTH',
  currency: 'USD',
  amount: 50000,
  category: null as { id: string; name: string } | null,
  history: [] as { cycleStart: Date; amount: number }[],
};
const split = (amount: number, transaction: object = {}) => ({
  amount,
  transaction: {
    type: 'EXPENSE',
    amount,
    currency: 'USD',
    merchantAmount: null,
    merchantCurrency: null,
    transactionDate: new Date('2026-03-10'),
    ...transaction,
  },
});
const cycleOf = async (overrides: object, date: string) => {
  db.budget.findMany.mockResolvedValue([{ ...budget, ...overrides }]);
  return (await listBudgets('viewer', date))[0].cycle;
};

beforeEach(() => {
  vi.clearAllMocks();
  vi.useFakeTimers({ now: new Date('2026-03-15T12:00:00Z') });
  db.transactionSplit.findMany.mockResolvedValue([]);
  convertCurrency.mockImplementation(async (amount: number) => amount);
});
afterEach(() => {
  vi.useRealTimers();
});

it.each([
  ['WEEK', '2026-03-15', '2026-03-09', '2026-03-16'],
  ['WEEK', '2026-01-01', '2025-12-29', '2026-01-05'],
  ['MONTH', '2026-01-31', '2026-01-01', '2026-02-01'],
  ['YEAR', '2026-03-15', '2026-01-01', '2027-01-01'],
  ['DAY', '2026-03-15', '2026-03-15', '2026-03-16'],
])('bounds a %s cycle around %s', async (period, date, start, end) => {
  expect(await cycleOf({ period }, date)).toMatchObject({ start: new Date(start), end: new Date(end) });
});

it('subtracts refunds, shares the merchant amount and sets conversions aside', async () => {
  db.transactionSplit.findMany.mockResolvedValue([
    split(10000),
    split(3000, { type: 'REFUND' }),
    split(5000, { amount: 10000, currency: 'EUR', merchantCurrency: 'USD', merchantAmount: 12000 }),
    split(2000, { currency: 'GBP' }),
    split(900, { currency: 'XOF' }),
  ]);
  convertCurrency.mockImplementation(async (amount: number, from: string) =>
    from === 'XOF' ? { error: 'no rate' } : from === 'GBP' ? amount * 2 : amount,
  );

  expect(await cycleOf({}, '2026-03-15')).toMatchObject({
    spent: 17000,
    converted: [{ currency: 'GBP', amount: 2000 }],
    unconverted: [{ currency: 'XOF', amount: 900 }],
  });
  expect(db.transactionSplit.findMany.mock.calls[0][0].where).not.toHaveProperty('categories');
});

it.each([
  [8400, 'on-track'],
  [8500, 'close'],
  [10000, 'close'],
  [10001, 'over'],
])('rates %i spent of 10000 as %s', async (spent, health) => {
  db.transactionSplit.findMany.mockResolvedValue([split(spent)]);

  expect(await cycleOf({ amount: 10000 }, '2026-03-15')).toMatchObject({ health });
});

it('filters by the category when the budget has one', async () => {
  await cycleOf({ category: { id: 'c1', name: 'Food' } }, '2026-03-15');

  expect(db.transactionSplit.findMany.mock.calls[0][0].where.categories).toEqual({ some: { id: 'c1' } });
});

it('returns every cycle with its status and limit, out to a later override', async () => {
  db.budget.findFirst.mockResolvedValue({
    ...budget,
    createdAt: new Date('2026-02-20T08:00:00Z'),
    history: [
      { cycleStart: new Date('2026-04-01'), amount: 60000 },
      { cycleStart: new Date('2026-07-01'), amount: 70000 },
    ],
  });

  const history = await getBudgetHistory('viewer', 'b1');

  expect(history?.cycles.map(({ status, limit }) => [status, limit])).toEqual([
    ['frozen', 50000],
    ['current', 50000],
    ['override', 60000],
    ['default', 50000],
    ['default', 50000],
    ['override', 70000],
  ]);
});

it('returns null for a budget that is not the user’s', async () => {
  db.budget.findFirst.mockResolvedValue(null);

  expect(await getBudgetHistory('viewer', 'theirs')).toBeNull();
  expect(db.budget.findFirst.mock.calls[0][0].where).toEqual({ id: 'theirs', userId: 'viewer' });
});
