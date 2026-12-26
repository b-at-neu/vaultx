import { expect, it, vi } from 'vitest';

import { listPeople } from '@/prisma/data/person';

const db = vi.hoisted(() => ({ person: { findMany: vi.fn() }, transaction: { findMany: vi.fn() } }));
vi.mock('server-only', () => ({}));
vi.mock('@/lib/db', () => ({ db }));

const me = { id: 'me', linkedUserId: 'viewer' };
const alex = { id: 'alex', linkedUserId: 'alex-user' };
const transaction = (type: string, paidBy: typeof me, person: typeof me, amount: number) => ({
  ...{ id: type, type, paidBy, userId: paidBy.linkedUserId, currency: 'USD', notes: 'private' },
  splits: [{ person, amount }],
});

it('nets debts with a linked person and hides their notes', async () => {
  db.person.findMany.mockResolvedValue([alex]);
  db.transaction.findMany.mockResolvedValue([
    transaction('EXPENSE', me, alex, 40),
    transaction('REFUND', me, alex, 10),
    transaction('SETTLEMENT', alex, me, 25),
  ]);

  const [{ balances, history }] = await listPeople('viewer');

  expect(balances).toEqual([{ currency: 'USD', amount: 5 }]);
  expect(history.map(({ balance }) => balance)).toEqual([5, 30, 40]);
  expect(history.map(({ notes }) => notes)).toEqual([null, 'private', 'private']);
});

it('marks only payments on a schedule that is not deleted as recurring', async () => {
  db.person.findMany.mockResolvedValue([alex]);
  db.transaction.findMany.mockResolvedValue([
    { ...transaction('EXPENSE', me, alex, 40), recurringPayment: { deletedAt: null } },
    { ...transaction('REFUND', me, alex, 10), recurringPayment: { deletedAt: new Date('2026-04-01') } },
  ]);

  const [{ history }] = await listPeople('viewer');

  expect(history.map(({ isRecurring }) => isRecurring)).toEqual([false, true]);
});
