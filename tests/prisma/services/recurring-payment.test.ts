import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import {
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
}));
vi.mock('@/prisma/data/session', () => ({ requireUserDb: m.requireUserDb }));
vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }));
beforeEach(() => {
  vi.clearAllMocks();
  vi.useFakeTimers({ now: new Date('2026-03-18T12:00:00Z') });
  m.requireUserDb.mockResolvedValue({
    user: { id: 'u1' },
    db: { transaction: m.transaction, recurringPayment: m.recurringPayment },
  });
});
afterEach(() => vi.useRealTimers());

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
  ['upcoming', '2026-01-10', '2026-04-10', true, null, '2026-04-10'],
  ['first payment in the future', '2026-05-10', '2026-06-10', true, null, '2026-06-10'],
  ['overdue and running', '2026-01-10', '2026-02-10', true, null, '2026-02-10'],
  ['due today and running', '2026-01-18', '2026-03-18', true, null, '2026-03-18'],
  ['overdue and paused', '2026-01-10', '2026-02-10', false, null, '2026-04-10'],
  ['overdue and ended', '2026-01-10', '2026-03-10', true, '2026-03-01', '2026-04-10'],
])('recalculates a schedule that is %s', async (_, startDate, nextDueDate, active, endDate, expected) => {
  m.recurringPayment.findFirst.mockResolvedValue({
    startDate: new Date(startDate),
    nextDueDate: new Date(nextDueDate),
    endDate: endDate && new Date(endDate),
    active,
  });
  await updateRecurringPayment(id, input);
  expect(m.recurringPayment.update.mock.calls[0][0].data.nextDueDate).toEqual(new Date(expected));
  expect(m.transaction.update).not.toHaveBeenCalled();
});

it('leaves the next date alone on pause and moves it forward on resume', async () => {
  m.recurringPayment.findFirst.mockResolvedValue({
    ...input,
    startDate: new Date('2026-01-10'),
    nextDueDate: new Date('2026-02-10'),
    active: false,
  });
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
