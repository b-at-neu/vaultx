import { afterAll, beforeAll, expect, it, vi } from 'vitest';

import { listVendors } from '@/prisma/data/vendor';

const db = vi.hoisted(() => ({ vendor: { findMany: vi.fn() } }));
vi.mock('server-only', () => ({}));
vi.mock('@/lib/db', () => ({ db }));

beforeAll(() => vi.useFakeTimers({ now: new Date('2026-12-15T12:00:00Z') }));
afterAll(() => vi.useRealTimers());

it("sums the user's splits and counts each transaction once", async () => {
  db.vendor.findMany.mockResolvedValue([
    {
      id: 'v1',
      transactions: [
        { type: 'EXPENSE', currency: 'USD', splits: [{ amount: 6000 }, { amount: 500 }] },
        { type: 'REFUND', currency: 'USD', splits: [{ amount: 1000 }] },
      ],
    },
  ]);

  expect(await listVendors('u1')).toEqual([
    { id: 'v1', spent: [{ currency: 'USD', amount: 5500 }], transactionCount: 2 },
  ]);
});

it("only reads this year's transactions and the user's own splits", async () => {
  db.vendor.findMany.mockResolvedValue([]);
  await listVendors('u1');

  const person = { linkedUserId: 'u1', unlinkedAt: null };
  const { where, select } = db.vendor.findMany.mock.lastCall?.[0].select.transactions ?? {};
  expect(where).toEqual({
    userId: 'u1',
    type: { in: ['EXPENSE', 'REFUND'] },
    transactionDate: { gte: new Date('2026-01-01'), lt: new Date('2027-01-01') },
    splits: { some: { person } },
  });
  expect(select.splits.where).toEqual({ person });
});
