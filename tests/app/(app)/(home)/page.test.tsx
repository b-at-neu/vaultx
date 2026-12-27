import { renderToStaticMarkup } from 'react-dom/server';

import HomePage from '@/app/(app)/(home)/page';
import { afterAll, beforeAll, beforeEach, expect, it, vi } from 'vitest';

const getDashboard = vi.hoisted(() => vi.fn());
vi.mock('@/prisma/data/session', () => ({ requireUser: async () => ({ id: 'u1', email: 'me@example.com' }) }));
vi.mock('@/prisma/data/dashboard', () => ({ getDashboard }));

const empty = {
  accounts: [],
  cards: [],
  netWorth: [],
  spent: [],
  spendingBudget: null,
  budgets: [],
  owedToYou: [],
  youOwe: [],
  people: [],
  recentTransactions: [],
  comingUp: [],
};

beforeAll(() => vi.useFakeTimers({ now: new Date('2026-12-18'), toFake: ['Date'] }));
afterAll(() => vi.useRealTimers());
beforeEach(() => getDashboard.mockReset().mockResolvedValue(empty));

const render = async (month?: string) =>
  renderToStaticMarkup(await HomePage({ searchParams: Promise.resolve({ month }) })).replace(/<[^>]+>/g, '');

const budget = (name: string, spent: number, period = 'MONTH') => ({
  id: name,
  name,
  period,
  currency: 'USD',
  category: null,
  cycle: { limit: 300000, spent, health: 'on-track', converted: [], unconverted: [] },
});

it.each([
  [undefined, '2026-12', 'Spent this month'],
  ['abc', '2026-12', 'Budgets this month'],
  ['2026-11', '2026-11', 'Spent in November 2026'],
  ['2026-11', '2026-11', 'Budgets in November 2026'],
])('loads and labels month %s', async (month, loaded, label) => {
  const html = await render(month);

  expect(getDashboard).toHaveBeenCalledWith('u1', loaded, 'me@example.com');
  expect(html).toContain(label);
});

it.each([
  [231400, '$686.00 left of $3,000.00'],
  [305000, '$50.00 over $3,000.00'],
])('compares %s spent with the spending budget', async (spent, subline) => {
  getDashboard.mockResolvedValue({ ...empty, spendingBudget: budget('All', spent) });

  expect(await render()).toContain(subline);
});

it('shows the same budget status badge as Budgets', async () => {
  getDashboard.mockResolvedValue({ ...empty, spendingBudget: budget('All', 231400) });

  expect(await render()).toContain('On track');
});

it('leaves out weekly budgets and lists people with open balances first', async () => {
  const person = (name: string, balances: { currency: string; amount: number }[]) => ({
    id: name,
    name,
    status: 'not-linked',
    balances,
  });
  getDashboard.mockResolvedValue({
    ...empty,
    budgets: [budget('Groceries', 100), budget('Takeout', 100, 'WEEK')],
    people: [person('Jo', []), person('Alex', [{ currency: 'USD', amount: 4000 }])],
  });
  const html = await render();

  expect(html).toContain('Groceries');
  expect(html).not.toContain('Takeout');
  expect(html.indexOf('Alex')).toBeLessThan(html.indexOf('Jo'));
  expect(html).toContain('owes you $40.00');
});

it.each([
  ['linked', 'Linked'],
  ['wants-to-link', 'Wants to link'],
  ['invited', 'Invite sent'],
  ['not-linked', 'Not linked'],
])('says a %s person is "%s"', async (status, text) => {
  getDashboard.mockResolvedValue({ ...empty, people: [{ id: 'p1', name: 'Alex', status, balances: [] }] });

  expect(await render()).toContain(text);
});

it('describes each kind of card', async () => {
  const card = (name: string, type: string, owed: number) => ({
    id: name,
    name,
    type,
    owed,
    currency: 'USD',
    account: type === 'DEBIT' ? { name: 'Checking' } : null,
  });
  getDashboard.mockResolvedValue({
    ...empty,
    cards: [card('a', 'CREDIT', 156000), card('b', 'CREDIT', -2000), card('c', 'DEBIT', 0)],
  });
  const html = await render();

  for (const text of ['$1,560.00 owed', '$20.00 in credit', 'Uses Checking']) expect(html).toContain(text);
});

it.each([
  [false, '+$40.00'],
  [true, '$40.00'],
])('signs a repeating payback you sent: %s', async (sent, amount) => {
  const transaction = {
    type: 'SETTLEMENT',
    description: 'Payback',
    paidBy: { isYou: sent },
    splits: [{ isYou: !sent, person: { id: 'p1', name: 'Alex' } }],
    amount: 4000,
    currency: 'USD',
  };
  const schedule = { id: 's1', interval: 1, unit: 'MONTH', nextDueDate: new Date('2026-12-20'), transaction };
  getDashboard.mockResolvedValue({ ...empty, comingUp: [schedule] });
  const html = await render();

  expect(html.includes('+$40.00')).toBe(!sent);
  expect(html).toContain(amount);
  expect(html).not.toContain('shared with');
});

it('shows every empty state to a new user', async () => {
  const html = await render();

  for (const text of [
    'No monthly spending budget',
    'No monthly budgets yet',
    'No transactions yet',
    'No people yet',
    'No accounts or cards yet',
    'Nothing scheduled',
    'Nobody owes you',
    'all settled',
  ])
    expect(html).toContain(text);
});
