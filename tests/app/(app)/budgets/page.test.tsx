import { renderToStaticMarkup } from 'react-dom/server';

import BudgetsPage from '@/app/(app)/budgets/page';
import { afterAll, beforeAll, beforeEach, expect, it, vi } from 'vitest';

const listBudgets = vi.hoisted(() => vi.fn());
const getBudgetHistory = vi.hoisted(() => vi.fn());
vi.mock('next/navigation', () => ({ useSearchParams: () => new URLSearchParams() }));
vi.mock('@/prisma/data/session', () => ({ requireUser: async () => ({ id: 'u1' }) }));
vi.mock('@/prisma/data/budget', () => ({ listBudgets, getBudgetHistory }));
vi.mock('@/prisma/data/category', () => ({ listCategories: async () => [] }));
vi.mock('@/prisma/services/budget', () => ({}));

beforeAll(() => vi.useFakeTimers({ now: new Date('2026-12-18'), toFake: ['Date'] }));
afterAll(() => vi.useRealTimers());
beforeEach(() => {
  listBudgets.mockReset().mockResolvedValue([]);
  getBudgetHistory.mockReset().mockResolvedValue(null);
});

const render = async (params: Awaited<Parameters<typeof BudgetsPage>[0]['searchParams']> = {}) =>
  renderToStaticMarkup(await BudgetsPage({ searchParams: Promise.resolve(params) }));

const budget = (id: string, spent: number, { period = 'MONTH', currency = 'USD', health = 'on-track' } = {}) => ({
  id,
  name: id,
  period,
  currency,
  category: null,
  cycle: {
    start: new Date('2026-12-01'),
    end: new Date('2027-01-01'),
    limit: 10000,
    spent,
    status: 'current',
    health,
    converted: [],
    unconverted: [],
  },
});

it.each([
  [undefined, '2026-12-18'],
  ['2026-11', '2026-11-01'],
  ['abc', '2026-12-18'],
])('asks for the cycles of month %s', async (month, date) => {
  await render({ month });

  expect(listBudgets).toHaveBeenCalledWith('u1', date);
});

it('totals only monthly budgets, one line per currency', async () => {
  listBudgets.mockResolvedValue([
    budget('a', 1000),
    budget('b', 2000),
    budget('c', 500, { currency: 'EUR' }),
    budget('d', 7000, { period: 'WEEK' }),
    budget('e', 8000, { period: 'YEAR' }),
  ]);
  const totals = (await render()).split('<h2')[0];

  for (const amount of ['$200.00', '$30.00', '$170.00', '€100.00', '€5.00', '€95.00']) expect(totals).toContain(amount);
});

it.each([
  ['on-track', 'On track'],
  ['close', 'Close'],
  ['over', 'Over'],
])('labels a %s budget as %s', async (health, label) => {
  listBudgets.mockResolvedValue([budget('Dining', 1000, { health })]);

  expect(await render()).toContain(`>${label}</span>`);
});

it('offers a new budget from the empty state', async () => {
  const empty = (await render()).split('No budgets yet')[1];

  expect(empty).toContain('Add budget');
});

it('gives each card a pencil to edit it', async () => {
  listBudgets.mockResolvedValue([budget('Dining', 1000)]);

  expect(await render()).toContain('aria-label="Edit Dining"');
});

it('loads a history only when a budget is chosen', async () => {
  await render();
  expect(getBudgetHistory).not.toHaveBeenCalled();

  await render({ budget: 'b1' });
  expect(getBudgetHistory).toHaveBeenCalledWith('u1', 'b1');
});
