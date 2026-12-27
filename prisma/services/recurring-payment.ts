'use server';

import { revalidatePath } from 'next/cache';
import { headers } from 'next/headers';

import { z } from 'zod';

import { requireUserDb } from '@/prisma/data/session';
import type { RecurringPayment } from '@/prisma/generated/client';

import { type ErrorType, isErrorType, parseInput } from '@/lib/action';
import { checkCronAuthorization } from '@/lib/cron';
import { db, dbAs } from '@/lib/db';
import { getNextDueDate } from '@/lib/recurring-payments';
import { type RecurringPaymentInput, recurringPaymentSchema } from '@/lib/validations';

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

  // After today, and never the first payment again.
  const after = new Date(Math.max(existing.startDate.getTime(), new Date().setUTCHours(0, 0, 0, 0)));
  const nextDueDate = getNextDueDate({ ...parsed, startDate: existing.startDate }, after);

  const schedule = await db.recurringPayment.update({
    where: { id },
    data: { ...parsed, endDate, nextDueDate, updatedById: user.id },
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

  const after = new Date(Math.max(existing.startDate.getTime(), new Date().setUTCHours(0, 0, 0, 0)));

  const schedule = await db.recurringPayment.update({
    where: { id },
    data: { active, ...(active && { nextDueDate: getNextDueDate(existing, after) }), updatedById: user.id },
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

/**
 * Creates every payment that is due on a schedule, copying the newest one in the series. Only the daily job may call it.
 *
 * @param id - The id of the repeating payment.
 * @returns The created transactions, oldest first.
 */
export async function createDuePayments(id: string) {
  if (!checkCronAuthorization(await headers())) throw new Error('Unauthorized');
  z.uuid().parse(id);
  const schedule = await db.recurringPayment.findFirst({ where: { id, active: true } });
  if (!schedule) return [];

  const audit = { id: true, createdAt: true, updatedAt: true, deletedAt: true } as const;
  const actors = { createdById: true, updatedById: true, deletedById: true } as const;
  const latest = await db.transaction.findFirst({
    where: { recurringPaymentId: id },
    orderBy: [{ transactionDate: 'desc' }, { id: 'desc' }],
    omit: { ...audit, ...actors, metadata: true },
    include: { splits: { omit: { ...audit, ...actors, transactionId: true }, include: { categories: true } } },
  });
  if (!latest) return [];

  const { splits, ...fields } = latest;
  const { userId, endDate } = schedule;
  const owner = { createdById: userId, updatedById: userId };
  const client = dbAs(userId);
  const today = new Date(new Date().toISOString().slice(0, 10));
  const created = [];

  for (let due = schedule.nextDueDate; due <= today && (!endDate || due <= endDate);) {
    const nextDueDate = getNextDueDate(schedule, due);
    // The update only matches while this date is still due, so a second run can't create it again.
    const [, transaction] = await client.$transaction([
      client.recurringPayment.update({
        where: { id, active: true, nextDueDate: due },
        data: { nextDueDate, updatedById: userId },
      }),
      client.transaction.create({
        data: {
          ...fields,
          ...owner,
          transactionDate: due,
          splits: {
            create: splits.map(({ categories, ...split }) => ({
              ...split,
              ...owner,
              categories: { connect: categories.map((category) => ({ id: category.id })) },
            })),
          },
        },
      }),
    ]);
    created.push(transaction);
    due = nextDueDate;
  }

  return created;
}
