import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import {
  createDuePayments,
  createRecurringPayment,
  deleteRecurringPayment,
  setRecurringPaymentActive,
  updateRecurringPayment,
} from '@/prisma/services/recurring-payment';

const id = '01970000-0000-7000-8000-000000000001';
const m = vi.hoisted(() => ({
  requireUserDb: vi.fn(),
  transaction: { findFirst: vi.fn(), update: vi.fn() },
  recurringPayment: { create: vi.fn(), findFirst: vi.fn(), update: vi.fn(), delete: vi.fn() },
  findSchedule: vi.fn(),
  findLatest: vi.fn(),
  update: vi.fn(),
  create: vi.fn(),
  dbAs: vi.fn(),
  headers: vi.fn(),
}));
vi.mock('@/prisma/data/session', () => ({ requireUserDb: m.requireUserDb }));
vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }));
vi.mock('next/headers', () => ({ headers: m.headers }));
vi.mock('@/lib/db', () => ({
  db: { recurringPayment: { findFirst: m.findSchedule }, transaction: { findFirst: m.findLatest } },
  dbAs: m.dbAs,
}));

const schedule = {
  id,
  userId: 'u1',
  startDate: new Date('2026-01-01'),
  nextDueDate: new Date('2026-01-01'),
  endDate: null,
  interval: 1,
  unit: 'MONTH',
};
const latest = {
  description: 'Rent',
  amount: 1000,
  splits: [{ personId: 'p1', amount: 1000, categories: [{ id: 'c1', name: 'Housing' }] }],
};

beforeEach(() => {
  vi.clearAllMocks();
  vi.useFakeTimers({ now: new Date('2026-03-18T12:00:00Z') });
  m.requireUserDb.mockResolvedValue({
    user: { id: 'u1' },
    db: { transaction: m.transaction, recurringPayment: m.recurringPayment },
  });
  vi.stubEnv('CRON_SECRET', 'secret');
  m.headers.mockResolvedValue(new Headers({ authorization: 'Bearer secret' }));
  m.findSchedule.mockResolvedValue(schedule);
  m.findLatest.mockResolvedValue(latest);
  m.dbAs.mockReturnValue({
    recurringPayment: { update: m.update },
    transaction: { create: m.create },
    $transaction: (operations: Promise<unknown>[]) => Promise.all(operations),
  });
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
});

const input = { interval: 1, unit: 'MONTH' as const, endDate: null };
const transaction = { transactionDate: new Date('2026-01-10'), recurringPayment: null };

it.each([null, { deletedAt: new Date('2026-02-01') }])(
  'links the transaction without skipping dates when its schedule is %o',
  async (recurringPayment) => {
    m.transaction.findFirst.mockResolvedValue({ ...transaction, recurringPayment });
    await createRecurringPayment(id, input);
    expect(m.recurringPayment.create.mock.calls[0][0].data).toMatchObject({
      startDate: new Date('2026-01-10'),
      nextDueDate: new Date('2026-02-10'),
      transactions: { connect: { id } },
    });
  },
);

it.each([
  [{ ...transaction, recurringPayment: { deletedAt: null } }, input, 'That transaction already repeats.'],
  [transaction, { ...input, interval: 0 }, 'Enter a whole number from 1 to 365.'],
  [transaction, { ...input, endDate: '2026-01-10' }, 'The end date must be after the first payment.'],
  [null, input, 'That transaction could not be found.'],
])('refuses to create from %o with %o', async (row, payload, error) => {
  m.transaction.findFirst.mockResolvedValue(row);
  expect(await createRecurringPayment(id, payload)).toEqual({ error });
  expect(m.recurringPayment.create).not.toHaveBeenCalled();
});

it.each([
  ['already running', '2026-01-10', '2026-04-10'],
  ['due today', '2026-01-18', '2026-04-18'],
  ['yet to make its first payment', '2026-05-10', '2026-06-10'],
])('moves a schedule that is %s past today', async (_, startDate, expected) => {
  m.recurringPayment.findFirst.mockResolvedValue({ startDate: new Date(startDate) });
  await updateRecurringPayment(id, input);
  expect(m.recurringPayment.update.mock.calls[0][0].data.nextDueDate).toEqual(new Date(expected));
  expect(m.transaction.update).not.toHaveBeenCalled();
});

it('leaves the next date alone on pause and moves it forward on resume', async () => {
  m.recurringPayment.findFirst.mockResolvedValue({ ...input, startDate: new Date('2026-01-10') });
  await setRecurringPaymentActive(id, false);
  await setRecurringPaymentActive(id, true);
  const [[paused], [resumed]] = m.recurringPayment.update.mock.calls;
  expect(paused.data).toEqual({ active: false, updatedById: 'u1' });
  expect(resumed.data.nextDueDate).toEqual(new Date('2026-04-10'));
});

it('deletes the schedule without writing a transaction', async () => {
  m.recurringPayment.findFirst.mockResolvedValue({ id });
  m.recurringPayment.delete.mockResolvedValue({ id });
  expect(await deleteRecurringPayment(id)).toEqual({ id });
  expect(m.transaction.update).not.toHaveBeenCalled();
});

it('returns not-found for someone else’s schedule', async () => {
  const error = { error: 'That repeating payment could not be found.' };
  m.recurringPayment.findFirst.mockResolvedValue(null);
  expect(await updateRecurringPayment(id, input)).toEqual(error);
  expect(await setRecurringPaymentActive(id, false)).toEqual(error);
  expect(await deleteRecurringPayment(id)).toEqual(error);
  expect(m.recurringPayment.findFirst).toHaveBeenCalledWith({ where: { id, userId: 'u1' } });
  expect(m.recurringPayment.update).not.toHaveBeenCalled();
  expect(m.recurringPayment.delete).not.toHaveBeenCalled();
});

it('creates each missed payment as the owner with its splits and categories', async () => {
  expect(await createDuePayments(id)).toHaveLength(3);
  expect(m.dbAs).toHaveBeenCalledWith('u1');
  expect(m.findLatest.mock.calls[0][0].omit.metadata).toBe(true);
  expect(m.create.mock.calls[0][0].data).toEqual({
    description: 'Rent',
    amount: 1000,
    transactionDate: new Date('2026-01-01'),
    createdById: 'u1',
    updatedById: 'u1',
    splits: {
      create: [
        { personId: 'p1', amount: 1000, createdById: 'u1', updatedById: 'u1', categories: { connect: [{ id: 'c1' }] } },
      ],
    },
  });
  expect(m.update).toHaveBeenLastCalledWith({
    where: { id, active: true, nextDueDate: new Date('2026-03-01') },
    data: { nextDueDate: new Date('2026-04-01'), updatedById: 'u1' },
  });
});

it('creates nothing after the end date', async () => {
  m.findSchedule.mockResolvedValue({ ...schedule, endDate: new Date('2026-02-01') });

  expect(await createDuePayments(id)).toHaveLength(2);
});

it('refuses to create payments without the cron secret', async () => {
  m.headers.mockResolvedValue(new Headers());

  await expect(createDuePayments(id)).rejects.toThrow('Unauthorized');
  expect(m.findSchedule).not.toHaveBeenCalled();
});

it('skips a series with no transaction left', async () => {
  m.findLatest.mockResolvedValue(null);

  expect(await createDuePayments(id)).toEqual([]);
  expect(m.update).not.toHaveBeenCalled();
});
