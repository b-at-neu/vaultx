import { expect, it, vi } from 'vitest';

import { getBalances } from '@/prisma/data/balances';

const db = vi.hoisted(() => ({
  transaction: { findMany: vi.fn() },
  account: { findMany: vi.fn() },
  card: { findMany: vi.fn() },
}));
vi.mock('server-only', () => ({}));
vi.mock('@/lib/db', () => ({ db }));

it('returns balances over the user accounts and credit cards', async () => {
  db.transaction.findMany.mockResolvedValue([
    { type: 'EXPENSE', amount: 100, toAmount: null, currency: 'USD', accountId: null, toAccountId: null, cardId: 'c1' },
  ]);
  db.account.findMany.mockResolvedValue([]);
  db.card.findMany.mockResolvedValue([{ id: 'c1', name: 'Visa', currency: 'USD' }]);

  expect((await getBalances('u1')).netWorth).toEqual([{ currency: 'USD', amount: -100 }]);
  expect(db.card.findMany).toHaveBeenCalledWith(expect.objectContaining({ where: { userId: 'u1', type: 'CREDIT' } }));
});
