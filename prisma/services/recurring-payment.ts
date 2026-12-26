'use server';

import { revalidatePath } from 'next/cache';

import { z } from 'zod';

import { requireUserDb } from '@/prisma/data/session';
import type { RecurringPayment } from '@/prisma/generated/client';

import { type ErrorType, isErrorType, parseInput } from '@/lib/action';
import { getNextDueDate } from '@/lib/recurring-payments';
import { type RecurringPaymentInput, recurringPaymentSchema } from '@/lib/validations';

/**
 * Works out the next due date of an existing schedule under a new rhythm.
 * Never repeats the first payment, keeps what is still owed, and skips dates missed while paused or ended.
 *
 * @param schedule - The schedule as currently stored.
 * @param rhythm - The interval and unit to follow from now on.
 * @returns The next due date.
 */
function recalculateNextDueDate(
  { startDate, nextDueDate, endDate, active }: RecurringPayment,
  { interval, unit }: Pick<RecurringPayment, 'interval' | 'unit'>,
) {
  const today = new Date(new Date().setUTCHours(0, 0, 0, 0));
  const dayBefore = (date: Date) => new Date(date.getTime() - 86_400_000);
  const isRunning = active && (!endDate || endDate >= nextDueDate);

  let after = startDate > today ? startDate : today;
  if (nextDueDate <= today) after = dayBefore(isRunning ? nextDueDate : today);

  return getNextDueDate({ startDate, interval, unit }, after);
}

/**
 * Starts a repeating payment from one of the signed-in user's transactions.
 *
 * @param transactionId - The transaction that is the first payment.
 * @param input - Untrusted interval, unit and end date (YYYY-MM-DD).
 * @returns The new schedule, or an `ErrorType` for expected failures.
 */
export async function createRecurringPayment(
  transactionId: string,
  input: RecurringPaymentInput,
): Promise<RecurringPayment | ErrorType> {
  const { user, db } = await requireUserDb();
  if (!z.uuid().safeParse(transactionId).success) return { error: 'That transaction could not be found.' };

  const parsed = parseInput(recurringPaymentSchema, input);
  if (isErrorType(parsed)) return parsed;

  const transaction = await db.transaction.findFirst({
    where: { id: transactionId, userId: user.id },
    include: { recurringPayment: true },
  });
  if (!transaction) return { error: 'That transaction could not be found.' };
  if (transaction.recurringPayment && !transaction.recurringPayment.deletedAt)
    return { error: 'That transaction already repeats.' };

  const startDate = transaction.transactionDate;
  const endDate = parsed.endDate ? new Date(parsed.endDate) : null;
  if (endDate && endDate <= startDate) return { error: 'The end date must be after the first payment.' };

  const schedule = await db.recurringPayment.create({
    data: {
      ...parsed,
      startDate,
      endDate,
      nextDueDate: getNextDueDate({ ...parsed, startDate }, startDate),
      userId: user.id,
      createdById: user.id,
      updatedById: user.id,
      transactions: { connect: { id: transactionId } },
    },
  });
  revalidatePath('/', 'layout');
  return schedule;
}

/**
 * Changes how often a repeating payment happens and when it stops, leaving past transactions as they are.
 *
 * @param id - The schedule id.
 * @param input - Untrusted interval, unit and end date (YYYY-MM-DD).
 * @returns The updated schedule, or an `ErrorType` for expected failures.
 */
export async function updateRecurringPayment(
  id: string,
  input: RecurringPaymentInput,
): Promise<RecurringPayment | ErrorType> {
  const { user, db } = await requireUserDb();
  if (!z.uuid().safeParse(id).success) return { error: 'That repeating payment could not be found.' };

  const parsed = parseInput(recurringPaymentSchema, input);
  if (isErrorType(parsed)) return parsed;

  const existing = await db.recurringPayment.findFirst({ where: { id, userId: user.id } });
  if (!existing) return { error: 'That repeating payment could not be found.' };

  const endDate = parsed.endDate ? new Date(parsed.endDate) : null;
  if (endDate && endDate <= existing.startDate) return { error: 'The end date must be after the first payment.' };

  const schedule = await db.recurringPayment.update({
    where: { id },
    data: { ...parsed, endDate, nextDueDate: recalculateNextDueDate(existing, parsed), updatedById: user.id },
  });
  revalidatePath('/', 'layout');
  return schedule;
}

/**
 * Pauses or resumes a repeating payment.
 *
 * @param id - The schedule id.
 * @param active - False to pause, true to resume.
 * @returns The updated schedule, or an `ErrorType` for expected failures.
 */
export async function setRecurringPaymentActive(id: string, active: boolean): Promise<RecurringPayment | ErrorType> {
  const { user, db } = await requireUserDb();
  if (!z.uuid().safeParse(id).success) return { error: 'That repeating payment could not be found.' };
  z.boolean().parse(active);

  const existing = await db.recurringPayment.findFirst({ where: { id, userId: user.id } });
  if (!existing) return { error: 'That repeating payment could not be found.' };

  const schedule = await db.recurringPayment.update({
    where: { id },
    data: { active, ...(active && { nextDueDate: recalculateNextDueDate(existing, existing) }), updatedById: user.id },
  });
  revalidatePath('/', 'layout');
  return schedule;
}

/**
 * Soft-deletes a repeating payment, leaving its transactions as they are.
 *
 * @param id - The schedule id.
 * @returns The deleted schedule, or an `ErrorType` for expected failures.
 */
export async function deleteRecurringPayment(id: string): Promise<RecurringPayment | ErrorType> {
  const { user, db } = await requireUserDb();
  if (!z.uuid().safeParse(id).success) return { error: 'That repeating payment could not be found.' };

  if (!(await db.recurringPayment.findFirst({ where: { id, userId: user.id } })))
    return { error: 'That repeating payment could not be found.' };

  const schedule = await db.recurringPayment.delete({ where: { id } });
  revalidatePath('/', 'layout');
  return schedule;
}
