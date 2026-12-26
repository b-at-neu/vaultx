import { afterAll, beforeAll, expect, it, vi } from 'vitest';

import { listCategories } from '@/prisma/data/category';

const db = vi.hoisted(() => ({ category: { findMany: vi.fn() } }));
vi.mock('server-only', () => ({}));
vi.mock('@/lib/db', () => ({ db }));

beforeAll(() => vi.useFakeTimers({ now: new Date('2026-12-15T12:00:00Z') }));
afterAll(() => vi.useRealTimers());

const split = (type: string, currency: string, amount: number) => ({ amount, transaction: { type, currency } });

it('totals spending and income per currency', async () => {
  db.category.findMany.mockResolvedValue([
    {
      id: 'c1',
      splits: [
        split('EXPENSE', 'USD', 6000),
        split('REFUND', 'USD', 1000),
        split('EXPENSE', 'EUR', 500),
        split('INCOME', 'USD', 3000),
      ],
    },
    { id: 'c2', splits: [] },
  ]);

  expect(await listCategories('u1')).toEqual([
    {
      id: 'c1',
      spent: [
        { currency: 'EUR', amount: 500 },
        { currency: 'USD', amount: 5000 },
      ],
      income: [{ currency: 'USD', amount: 3000 }],
      splitCount: 4,
    },
    { id: 'c2', spent: [], income: [], splitCount: 0 },
  ]);
});

it("only reads the user's live splits of the current month", async () => {
  db.category.findMany.mockResolvedValue([]);
  await listCategories('u1');

  expect(db.category.findMany.mock.lastCall?.[0].select.splits.where).toEqual({
    person: { linkedUserId: 'u1', unlinkedAt: null },
    transaction: {
      deletedAt: null,
      type: { in: ['EXPENSE', 'REFUND', 'INCOME'] },
      transactionDate: { gte: new Date('2026-12-01'), lt: new Date('2027-01-01') },
    },
  });
});
