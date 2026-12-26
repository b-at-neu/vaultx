import { expect, it, vi } from 'vitest';

import { getRecurringPayments } from '@/prisma/data/recurring-payment';

const db = vi.hoisted(() => ({ recurringPayment: { findMany: vi.fn() }, transactionSplit: { findMany: vi.fn() } }));
vi.mock('server-only', () => ({}));
vi.mock('@/lib/db', () => ({ db }));

it('adds your recorded and still due amounts', async () => {
  vi.useFakeTimers({ now: new Date('2026-03-10') });
  const me = { linkedUserId: 'me', unlinkedAt: null };
  const splits = [{ amount: 100, person: me, categories: [] }];
  db.recurringPayment.findMany.mockResolvedValue([
    {
      interval: 1,
      unit: 'WEEK',
      startDate: new Date('2026-03-02'),
      endDate: null,
      nextDueDate: new Date('2026-03-16'),
      active: true,
      transactions: [{ type: 'EXPENSE', currency: 'USD', paidBy: me, splits }],
    },
  ]);
  db.transactionSplit.findMany.mockResolvedValue([{ amount: 70, transaction: { type: 'EXPENSE', currency: 'USD' } }]);

  const { monthly } = await getRecurringPayments('me');

  // Still due on 16, 23 and 30 March.
  expect(monthly.out).toEqual([{ currency: 'USD', amount: 370 }]);
  vi.useRealTimers();
});
