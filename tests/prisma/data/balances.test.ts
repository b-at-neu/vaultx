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
    { type: 'EXPENSE', amount: 100, toAmount: null, accountId: null, toAccountId: null, cardId: 'c1' },
  ]);
  db.account.findMany.mockResolvedValue([]);
  db.card.findMany.mockResolvedValue([{ id: 'c1', name: 'Visa', currency: 'USD' }]);

  expect((await getBalances('u1')).netWorth).toEqual([{ currency: 'USD', amount: -100 }]);
  expect(db.card.findMany).toHaveBeenCalledWith(expect.objectContaining({ where: { userId: 'u1', type: 'CREDIT' } }));
});

it('counts a payback someone else recorded into your account', async () => {
  db.transaction.findMany.mockResolvedValue([
    { type: 'SETTLEMENT', amount: 100, toAmount: null, accountId: 'theirs', toAccountId: 'a1', cardId: null },
  ]);
  db.account.findMany.mockResolvedValue([{ id: 'a1', name: 'Checking', currency: 'USD' }]);
  db.card.findMany.mockResolvedValue([]);

  expect((await getBalances('u1')).netWorth).toEqual([{ currency: 'USD', amount: 100 }]);
  expect(db.transaction.findMany).toHaveBeenCalledWith(
    expect.objectContaining({ where: { OR: [{ userId: 'u1' }, { toAccount: { userId: 'u1' } }] } }),
  );
});
