import { beforeEach, expect, it, vi } from 'vitest';

import { getSpending, getTransaction, getTransactionOptions, listTransactions } from '@/prisma/data/transaction';

const db = vi.hoisted(() => ({
  transaction: { findMany: vi.fn(), findFirst: vi.fn() },
  transactionSplit: { findMany: vi.fn() },
  person: { findMany: vi.fn() },
  card: { findMany: vi.fn() },
  account: { findMany: vi.fn() },
  category: { findMany: vi.fn() },
  vendor: { findMany: vi.fn() },
}));
vi.mock('server-only', () => ({}));
vi.mock('@/lib/db', () => ({ db }));

const person = (id: string, linkedUserId: string | null) => ({ id, name: id, linkedUserId, unlinkedAt: null });
const split = (id: string, linkedUserId: string | null) => ({
  id,
  amount: 50,
  description: null,
  person: person(`person-${id}`, linkedUserId),
  categories: [
    { id: 'mine', name: 'Food', userId: 'viewer' },
    { id: 'theirs', name: 'Dining', userId: 'owner' },
  ],
});
const row = {
  id: 't1',
  userId: 'owner',
  type: 'EXPENSE',
  description: 'Dinner',
  transactionDate: new Date('2026-03-10'),
  amount: 100,
  currency: 'USD',
  merchantAmount: 90,
  merchantCurrency: 'EUR',
  toAmount: 1,
  notes: 'private',
  metadata: { source: 'import' },
  vendorId: 'v1',
  cardId: 'c1',
  accountId: 'a1',
  toAccountId: 'a2',
  recurringPaymentId: 'r1',
  paidBy: person('payer', 'owner'),
  vendor: { id: 'v1', name: 'Cafe' },
  card: { id: 'c1', name: 'Visa', type: 'CREDIT', userId: 'owner' },
  account: { id: 'a1', name: 'Checking', userId: 'owner' },
  toAccount: { id: 'a2', name: 'Savings', userId: 'owner' },
  recurringPayment: { interval: 1, unit: 'MONTH' },
  splits: [split('s1', 'viewer'), split('s2', 'owner')],
};

beforeEach(() => {
  vi.clearAllMocks();
  db.transaction.findMany.mockResolvedValue([]);
});

it('shows only the viewer split and no private fields on someone else transaction', async () => {
  db.transaction.findFirst.mockResolvedValue(row);

  const transaction = await getTransaction('viewer', 't1');

  expect(transaction?.splits.map(({ id }) => id)).toEqual(['s1']);
  expect(transaction?.splits[0].categories.map(({ id }) => id)).toEqual(['mine']);
  expect(transaction?.paidBy).toEqual({ id: 'payer', name: 'payer', isYou: false, isLinked: true });
  expect(transaction?.splits[0].person).toEqual({ id: 'person-s1', name: 'person-s1' });
  expect(transaction).toMatchObject({
    isOwner: false,
    card: null,
    cardId: null,
    account: null,
    accountId: null,
    toAccount: null,
    toAccountId: null,
    vendor: null,
    vendorId: null,
    notes: null,
    metadata: null,
    recurringPaymentId: null,
    merchantAmount: null,
    merchantCurrency: null,
    toAmount: null,
    recurringPayment: null,
  });
});

it('shows every split and the private fields on an own transaction', async () => {
  db.transaction.findFirst.mockResolvedValue(row);

  const transaction = await getTransaction('owner', 't1');

  expect(transaction?.splits.map(({ id }) => id)).toEqual(['s1', 's2']);
  expect(transaction).toMatchObject({ isOwner: true, notes: 'private', card: { id: 'c1' } });
});

it('hides a deleted schedule from the owner', async () => {
  db.transaction.findFirst.mockResolvedValue({ ...row, recurringPayment: { deletedAt: new Date('2026-04-01') } });

  expect(await getTransaction('owner', 't1')).toMatchObject({ recurringPayment: null, recurringPaymentId: null });
});

it('does not treat an unlinked Person as the viewer', async () => {
  const unlinked = { ...person('p1', 'viewer'), unlinkedAt: new Date('2026-04-01') };
  db.transaction.findFirst.mockResolvedValue({ ...row, splits: [{ ...split('s1', 'viewer'), person: unlinked }] });

  expect((await getTransaction('viewer', 't1'))?.splits).toEqual([]);
});

it('marks which split Persons are still linked to a user', async () => {
  const unlinked = { ...person('p3', 'someone'), unlinkedAt: new Date('2026-04-01') };
  db.transaction.findFirst.mockResolvedValue({
    ...row,
    splits: [split('s1', 'viewer'), split('s2', null), { ...split('s3', null), person: unlinked }],
  });

  const transaction = await getTransaction('owner', 't1');

  expect(transaction?.splits.map(({ isLinked }) => isLinked)).toEqual([true, false, false]);
});

it('limits list and detail to own transactions and those with a split for the viewer', async () => {
  const visible = [
    { userId: 'viewer' },
    { splits: { some: { person: { linkedUserId: 'viewer', unlinkedAt: null } } } },
  ];

  await listTransactions('viewer');
  await getTransaction('viewer', 't1');

  expect(db.transaction.findMany.mock.calls[0][0].where).toEqual({ AND: [{ OR: visible }] });
  expect(db.transaction.findFirst.mock.calls[0][0].where).toEqual({ id: 't1', OR: visible });
});

it('scopes search and card or account filters to the viewer', async () => {
  await listTransactions('viewer', { search: 'cafe', cardOrAccountId: 'c1' });

  const contains = { contains: 'cafe', mode: 'insensitive' };
  const owned = { id: 'c1', userId: 'viewer' };
  const [, search, cardOrAccount] = db.transaction.findMany.mock.calls[0][0].where.AND;
  expect(search.OR).toEqual([
    { description: contains },
    { vendor: { userId: 'viewer', name: contains } },
    { userId: 'viewer', notes: contains },
  ]);
  expect(cardOrAccount.OR).toEqual([{ card: owned }, { account: owned }, { toAccount: owned }]);
});

it('ends a December month range in the next year', async () => {
  await listTransactions('viewer', { month: '2026-12' });

  expect(db.transaction.findMany.mock.calls[0][0].where.AND[1]).toEqual({
    transactionDate: { gte: new Date('2026-12-01'), lt: new Date('2027-01-01') },
  });
});

it('subtracts refunds and keeps currencies separate', async () => {
  db.transactionSplit.findMany.mockResolvedValue([
    { amount: 100, transaction: { type: 'EXPENSE', currency: 'USD' } },
    { amount: 30, transaction: { type: 'REFUND', currency: 'USD' } },
    { amount: 20, transaction: { type: 'EXPENSE', currency: 'EUR' } },
  ]);

  expect(await getSpending('viewer', '2026-03')).toEqual([
    { currency: 'USD', amount: 70 },
    { currency: 'EUR', amount: 20 },
  ]);
});

it('lists the user as selfId, apart from the other people', async () => {
  db.person.findMany.mockResolvedValue([person('alex', 'alex-user'), person('me', 'viewer')]);
  for (const model of [db.card, db.account, db.category, db.vendor]) model.findMany.mockResolvedValue([]);

  const options = await getTransactionOptions('viewer');

  expect(options.selfId).toBe('me');
  expect(options.people).toEqual([{ id: 'alex', name: 'alex', isLinked: true }]);
  expect(db.vendor.findMany).toHaveBeenCalledWith({ where: { userId: 'viewer' }, orderBy: { name: 'asc' } });
});
