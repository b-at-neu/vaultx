import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import { getDashboard } from '@/prisma/data/dashboard';

const queries = vi.hoisted(() => ({
  getBalances: vi.fn(),
  getSpending: vi.fn(),
  listPeople: vi.fn(),
  listBudgets: vi.fn(),
  listTransactions: vi.fn(),
  getRecurringPayments: vi.fn(),
}));
vi.mock('server-only', () => ({}));
vi.mock('@/prisma/data/balances', () => queries);
vi.mock('@/prisma/data/budget', () => queries);
vi.mock('@/prisma/data/person', () => queries);
vi.mock('@/prisma/data/recurring-payment', () => queries);
vi.mock('@/prisma/data/transaction', () => queries);

const person = (id: string, balances: { currency: string; amount: number }[]) => ({
  id,
  name: id,
  email: null,
  isLinked: false,
  balances,
  history: [],
});
const schedule = (id: string, status = 'active', transaction: object | null = {}) => ({ id, status, transaction });

beforeEach(() => {
  vi.useFakeTimers({ now: new Date('2026-03-15') });
  queries.getBalances.mockResolvedValue({ netWorth: [], accounts: [], cards: [] });
  queries.getSpending.mockResolvedValue([]);
  queries.listPeople.mockResolvedValue([]);
  queries.listBudgets.mockResolvedValue([]);
  queries.listTransactions.mockResolvedValue([]);
  queries.getRecurringPayments.mockResolvedValue({ schedules: [] });
});

afterEach(() => {
  vi.useRealTimers();
});

it('totals what is owed each way without netting people and drops their history', async () => {
  queries.listPeople.mockResolvedValue([
    person('alex', [{ currency: 'USD', amount: 40 }]),
    person('bob', [
      { currency: 'EUR', amount: 10 },
      { currency: 'USD', amount: -25 },
    ]),
  ]);

  const { owedToYou, youOwe, people } = await getDashboard('viewer', '2026-03');

  expect(owedToYou).toEqual([
    { currency: 'EUR', amount: 10 },
    { currency: 'USD', amount: 40 },
  ]);
  expect(youOwe).toEqual([{ currency: 'USD', amount: 25 }]);
  expect(people[0]).toEqual({ id: 'alex', name: 'alex', isLinked: false, balances: [{ currency: 'USD', amount: 40 }] });
});

it('picks the monthly budget without a category as the spending budget', async () => {
  queries.listBudgets.mockResolvedValue([
    { id: 'weekly', period: 'WEEK', category: null },
    { id: 'food', period: 'MONTH', category: { id: 'c1' } },
    { id: 'all', period: 'MONTH', category: null },
  ]);

  expect((await getDashboard('viewer', '2026-03')).spendingBudget?.id).toBe('all');
});

it('shows the first 3 active schedules that have a transaction', async () => {
  queries.getRecurringPayments.mockResolvedValue({
    schedules: [
      schedule('a'),
      schedule('empty', 'active', null),
      schedule('b'),
      schedule('c'),
      schedule('d'),
      schedule('paused', 'paused'),
    ],
  });

  expect((await getDashboard('viewer', '2026-03')).comingUp.map(({ id }) => id)).toEqual(['a', 'b', 'c']);
});

it('asks for budgets as of today in the current month and as of the 1st otherwise', async () => {
  await getDashboard('viewer', '2026-03');
  await getDashboard('viewer', '2026-02');

  expect(queries.listBudgets.mock.calls.map(([, day]) => day)).toEqual(['2026-03-15', '2026-02-01']);
});
