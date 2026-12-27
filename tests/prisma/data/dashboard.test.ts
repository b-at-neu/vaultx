import { expect, it, vi } from 'vitest';

import { getDashboard } from '@/prisma/data/dashboard';

vi.mock('server-only', () => ({}));
vi.mock('@/prisma/data/balances', () => ({ getBalances: () => ({ cards: [{ id: 'credit', owed: 500 }] }) }));
vi.mock('@/prisma/data/card', () => ({ listCards: () => [{ id: 'credit' }, { id: 'debit' }] }));
vi.mock('@/prisma/data/budget', () => ({ listBudgets: () => [] }));
vi.mock('@/prisma/data/person', () => ({ listPeople: () => [40, -25].map((amount) => ({ balances: [{ amount }] })) }));
vi.mock('@/prisma/data/recurring-payment', () => ({ getRecurringPayments: () => ({ schedules: [] }) }));
vi.mock('@/prisma/data/transaction', () => ({ getSpending: () => [], listTransactions: () => [] }));

it('totals what is owed each way without netting people against each other', async () => {
  const { owedToYou, youOwe } = await getDashboard('viewer', '2026-03', 'viewer@example.com');
  expect(owedToYou).toMatchObject([{ amount: 40 }]);
  expect(youOwe).toMatchObject([{ amount: 25 }]);
});

it('returns every card, with what is owed on the credit cards', async () => {
  const { cards } = await getDashboard('viewer', '2026-03', 'viewer@example.com');
  expect(cards).toEqual([
    { id: 'credit', owed: 500 },
    { id: 'debit', owed: 0 },
  ]);
});
