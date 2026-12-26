import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import { getRecurringPayments } from '@/prisma/data/recurring-payment';

const db = vi.hoisted(() => ({ recurringPayment: { findMany: vi.fn() }, transactionSplit: { findMany: vi.fn() } }));
vi.mock('server-only', () => ({}));
vi.mock('@/lib/db', () => ({ db }));

const split = (linkedUserId: string, amount: number) => ({
  id: linkedUserId,
  amount,
  person: { id: linkedUserId, name: linkedUserId, linkedUserId, unlinkedAt: null },
  categories: [],
});
const transaction = (type: string, currency: string) => ({
  userId: 'me',
  type,
  currency,
  paidBy: { id: 'me', name: 'Me', linkedUserId: 'me', unlinkedAt: null },
  card: null,
  account: null,
  toAccount: null,
  splits: [split('me', 100), split('them', 900)],
});
const schedule = (id: string, fields: object = {}) => ({
  id,
  interval: 1,
  unit: 'MONTH',
  startDate: new Date('2026-03-02'),
  endDate: null,
  nextDueDate: new Date('2026-03-20'),
  active: true,
  transactions: [transaction('EXPENSE', 'USD')],
  ...fields,
});
const weekly = { unit: 'WEEK', nextDueDate: new Date('2026-03-16') };
const recorded = (type: string, amount: number, currency = 'USD') => ({ amount, transaction: { type, currency } });

beforeEach(() => {
  vi.useFakeTimers({ now: new Date('2026-03-10') });
  vi.clearAllMocks();
  db.recurringPayment.findMany.mockResolvedValue([]);
  db.transactionSplit.findMany.mockResolvedValue([]);
});
afterEach(() => {
  vi.useRealTimers();
});

it('adds your recorded and still due amounts, per currency', async () => {
  db.recurringPayment.findMany.mockResolvedValue([
    schedule('weekly', weekly),
    schedule('salary', { transactions: [transaction('INCOME', 'EUR')] }),
    schedule('transfer', { transactions: [transaction('TRANSFER', 'USD')] }),
  ]);
  db.transactionSplit.findMany.mockResolvedValue([recorded('EXPENSE', 100), recorded('REFUND', 30)]);

  const { monthly } = await getRecurringPayments('me');

  // Weekly: 16, 23 and 30 March are still due.
  expect(monthly).toEqual({ in: [{ currency: 'EUR', amount: 100 }], out: [{ currency: 'USD', amount: 370 }] });
});

it('counts nothing due for a paused schedule or after the end date', async () => {
  db.recurringPayment.findMany.mockResolvedValue([
    schedule('paused', { active: false }),
    schedule('ending', { ...weekly, endDate: new Date('2026-03-23') }),
  ]);
  db.transactionSplit.findMany.mockResolvedValue([recorded('EXPENSE', 5)]);

  const { monthly } = await getRecurringPayments('me');

  expect(monthly.out).toEqual([{ currency: 'USD', amount: 205 }]);
});

it('sorts by status and keeps a schedule with no transaction', async () => {
  db.recurringPayment.findMany.mockResolvedValue([
    schedule('ended', { endDate: new Date('2026-03-01') }),
    schedule('paused', { active: false }),
    schedule('empty', { transactions: [] }),
  ]);

  const { schedules, monthly } = await getRecurringPayments('me');

  expect(schedules.map(({ id, status }) => [id, status])).toEqual([
    ['empty', 'active'],
    ['paused', 'paused'],
    ['ended', 'ended'],
  ]);
  expect(schedules[0].transaction).toBeNull();
  expect(monthly.out).toEqual([]);
});

it('limits both reads to the user and skips deleted rows', async () => {
  await getRecurringPayments('me');

  expect(db.recurringPayment.findMany).toHaveBeenCalledWith(expect.objectContaining({ where: { userId: 'me' } }));
  expect(db.transactionSplit.findMany.mock.calls[0][0].where).toMatchObject({
    person: { linkedUserId: 'me', unlinkedAt: null },
    transaction: { userId: 'me', deletedAt: null, recurringPayment: { deletedAt: null } },
  });
});
