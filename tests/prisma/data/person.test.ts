import { beforeEach, expect, it, vi } from 'vitest';

import { listLinkRequests, listPeople } from '@/prisma/data/person';

const db = vi.hoisted(() => ({ person: { findMany: vi.fn() }, transaction: { findMany: vi.fn() } }));
vi.mock('server-only', () => ({}));
vi.mock('@/lib/db', () => ({ db }));

const person = (id: string, linkedUserId: string | null = null, unlinkedAt: Date | null = null) => ({
  id,
  name: id,
  email: null,
  linkedUserId,
  unlinkedAt,
});
const me = person('me', 'viewer');
const alex = person('alex', 'alex-user');
const bob = person('bob');
const alexSelf = person('alex-self', 'alex-user');

const transaction = (
  id: string,
  paidBy: ReturnType<typeof person>,
  splits: [ReturnType<typeof person>, number][],
  overrides: { type?: string; currency?: string; userId?: string } = {},
) => ({
  id,
  userId: 'viewer',
  type: 'EXPENSE',
  description: id,
  transactionDate: new Date('2026-03-10'),
  amount: 100,
  currency: 'USD',
  notes: 'private',
  recurringPaymentId: 'r1',
  paidBy,
  splits: splits.map(([splitPerson, amount]) => ({ person: splitPerson, amount })),
  ...overrides,
});

beforeEach(() => {
  vi.clearAllMocks();
  db.person.findMany.mockResolvedValue([alex, bob]);
});

it.each([
  ['EXPENSE', 40],
  ['SETTLEMENT', 40],
  ['REFUND', -40],
  ['INCOME', -40],
])('applies the %s debt sign in both directions', async (type, effect) => {
  db.transaction.findMany.mockResolvedValue([
    transaction('t1', me, [[alex, 40]], { type }),
    transaction('t2', alex, [[me, 40]], { type, currency: 'EUR' }),
  ]);

  const [{ balances }] = await listPeople('viewer');

  expect(balances).toEqual([
    { currency: 'EUR', amount: -effect },
    { currency: 'USD', amount: effect },
  ]);
});

it('creates no debt between you and Alex on a bill Bob paid', async () => {
  db.transaction.findMany.mockResolvedValue([
    transaction('t1', bob, [
      [me, 10],
      [alex, 20],
    ]),
  ]);

  const [alexResult, bobResult] = await listPeople('viewer');

  expect(alexResult).toMatchObject({ balances: [], history: [] });
  expect(bobResult.balances).toEqual([{ currency: 'USD', amount: -10 }]);
});

it('counts your Person for Alex and their self-Person as one party', async () => {
  db.transaction.findMany.mockResolvedValue([
    transaction('t1', me, [[alex, 40]]),
    transaction('t2', alexSelf, [[me, 25]], { userId: 'alex-user' }),
  ]);

  const [alexResult] = await listPeople('viewer');

  expect(alexResult).toMatchObject({ isLinked: true, balances: [{ currency: 'USD', amount: 15 }] });
});

it('keeps only the debts from your own records for an unlinked person', async () => {
  const unlinked = person('alex', 'alex-user', new Date('2026-04-01'));
  db.person.findMany.mockResolvedValue([unlinked]);
  db.transaction.findMany.mockResolvedValue([
    transaction('t1', me, [[unlinked, 40]]),
    transaction('t2', alexSelf, [[person('me-unlinked', 'viewer', new Date('2026-04-01')), 25]]),
  ]);

  const [result] = await listPeople('viewer');

  expect(result).toMatchObject({ isLinked: false, balances: [{ currency: 'USD', amount: 40 }] });
  expect(result.history.map(({ id }) => id)).toEqual(['t1']);
});

it('merges splits into one row and runs a balance per currency, dropping zero totals', async () => {
  db.transaction.findMany.mockResolvedValue([
    transaction('t1', me, [
      [alex, 30],
      [alex, 10],
    ]),
    transaction('t2', me, [[alex, 5]], { currency: 'EUR' }),
    transaction('t3', alex, [[me, 40]]),
  ]);

  const [{ balances, history }] = await listPeople('viewer');

  expect(balances).toEqual([{ currency: 'EUR', amount: 5 }]);
  expect(history.map(({ id, effect, balance }) => [id, effect, balance])).toEqual([
    ['t3', -40, 0],
    ['t2', 5, 5],
    ['t1', 40, 40],
  ]);
});

it('hides notes and recurrence on someone else record', async () => {
  db.transaction.findMany.mockResolvedValue([
    transaction('t1', me, [[alex, 40]]),
    transaction('t2', alex, [[me, 10]], { userId: 'alex-user' }),
  ]);

  const [{ history }] = await listPeople('viewer');

  expect(history).toMatchObject([
    { id: 't2', paidByYou: false, notes: null, isRecurring: false },
    { id: 't1', paidByYou: true, notes: 'private', isRecurring: true },
  ]);
});

it('lists link requests matching the full pending rule', async () => {
  db.person.findMany.mockResolvedValue([{ id: 'p1', user: { name: 'Alex', email: 'alex@example.com' } }]);

  expect(await listLinkRequests({ id: 'viewer', email: 'Me@Example.com' })).toEqual([
    { id: 'p1', name: 'Alex', email: 'alex@example.com' },
  ]);
  expect(db.person.findMany).toHaveBeenCalledWith(
    expect.objectContaining({
      where: {
        email: 'me@example.com',
        userId: { not: 'viewer' },
        OR: [{ linkedUserId: null }, { unlinkedAt: { not: null } }],
      },
      orderBy: { createdAt: 'asc' },
    }),
  );
});
