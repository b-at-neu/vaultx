'use server';

import { revalidatePath } from 'next/cache';

import { z } from 'zod';

import { requireUserDb } from '@/prisma/data/session';

import { type ErrorType, isErrorType, parseInput } from '@/lib/action';
import { getCycleStart } from '@/lib/budgets';
import { db, dbAs } from '@/lib/db';
import { type BudgetInput, budgetSchema } from '@/lib/validations';

/**
 * Creates a budget for the signed-in user and saves the limit of the current cycle.
 *
 * @param input - Untrusted budget payload; `amount` is in minor units.
 * @returns The new budget's id, or an `ErrorType` for expected failures.
 */
export async function createBudget(input: Omit<BudgetInput, 'date'>): Promise<{ id: string } | ErrorType> {
  const { user, db } = await requireUserDb();
  const parsed = parseInput(budgetSchema.omit({ date: true }), input);
  if (isErrorType(parsed)) return parsed;

  const { categoryId, period, amount } = parsed;
  if (
    categoryId &&
    !(await db.category.findFirst({ where: { id: categoryId, userId: user.id }, select: { id: true } }))
  )
    return { error: 'That category could not be found.' };

  const audit = { createdById: user.id, updatedById: user.id };
  const budget = await db.budget.create({
    data: {
      ...parsed,
      ...audit,
      userId: user.id,
      history: { create: { cycleStart: getCycleStart(period, new Date()), amount, ...audit } },
    },
    select: { id: true },
  });
  revalidatePath('/', 'layout');
  return { id: budget.id };
}

/**
 * Saves the limit of a budget's current cycle, unless that cycle already has one.
 *
 * @param id - The budget id.
 * @returns The current cycle's history row.
 */
export async function createBudgetCycle(id: string) {
  z.uuid().parse(id);
  const budget = await db.budget.findFirstOrThrow({ where: { id } });
  const cycleStart = getCycleStart(budget.period, new Date());

  const existing = await db.budgetHistory.findFirst({ where: { budgetId: id, cycleStart } });
  if (existing) return existing;

  const { userId, amount } = budget;
  return dbAs(userId).budgetHistory.create({
    data: { budgetId: id, cycleStart, amount, createdById: userId, updatedById: userId },
  });
}

/**
 * Updates a budget's name, category and default limit, leaving saved cycle limits as they are.
 *
 * @param id - The budget id to update.
 * @param input - Untrusted name, category and default limit in minor units.
 * @returns Nothing on success, or an `ErrorType` for expected failures.
 */
export async function updateBudget(
  id: string,
  input: Pick<BudgetInput, 'name' | 'categoryId' | 'amount'>,
): Promise<ErrorType | void> {
  const { user, db } = await requireUserDb();
  if (!z.uuid().safeParse(id).success) return { error: 'That budget could not be found.' };

  const parsed = parseInput(budgetSchema.pick({ name: true, categoryId: true, amount: true }), input);
  if (isErrorType(parsed)) return parsed;

  const existing = await db.budget.findFirst({ where: { id, userId: user.id }, select: { categoryId: true } });
  if (!existing) return { error: 'That budget could not be found.' };

  const { categoryId } = parsed;
  if (
    categoryId &&
    categoryId !== existing.categoryId &&
    !(await db.category.findFirst({ where: { id: categoryId, userId: user.id }, select: { id: true } }))
  )
    return { error: 'That category could not be found.' };

  await db.budget.update({ where: { id }, data: { ...parsed, updatedById: user.id } });
  revalidatePath('/', 'layout');
}

/**
 * Soft-deletes a budget owned by the signed-in user.
 *
 * @param id - The budget id to delete.
 * @returns Nothing on success, or an `ErrorType` for expected failures.
 */
export async function deleteBudget(id: string): Promise<ErrorType | void> {
  const { user, db } = await requireUserDb();
  if (!z.uuid().safeParse(id).success) return { error: 'That budget could not be found.' };

  const { count } = await db.budget.deleteMany({ where: { id, userId: user.id } });
  if (count === 0) return { error: 'That budget could not be found.' };
  revalidatePath('/', 'layout');
}

/**
 * Sets the limit of the current or a future cycle of a budget.
 *
 * @param id - The budget id.
 * @param input - Untrusted day within the cycle (YYYY-MM-DD) and limit in minor units.
 * @returns Nothing on success, or an `ErrorType` for expected failures.
 */
export async function setBudgetLimit(
  id: string,
  input: Pick<BudgetInput, 'date' | 'amount'>,
): Promise<ErrorType | void> {
  const { user, db } = await requireUserDb();
  if (!z.uuid().safeParse(id).success) return { error: 'That budget could not be found.' };

  const parsed = parseInput(budgetSchema.pick({ date: true, amount: true }), input);
  if (isErrorType(parsed)) return parsed;

  const budget = await db.budget.findFirst({ where: { id, userId: user.id }, select: { period: true } });
  if (!budget) return { error: 'That budget could not be found.' };

  const cycleStart = getCycleStart(budget.period, new Date(parsed.date));
  if (cycleStart < getCycleStart(budget.period, new Date()))
    return { error: "Past cycles are frozen and can't be changed." };
  const latest = new Date();
  latest.setUTCFullYear(latest.getUTCFullYear() + 5);
  if (cycleStart > latest) return { error: 'Choose a cycle within the next 5 years.' };

  const { amount } = parsed;
  const { count } = await db.budgetHistory.updateMany({
    where: { budgetId: id, cycleStart },
    data: { amount, updatedById: user.id },
  });
  if (count === 0)
    await db.budgetHistory.create({
      data: { budgetId: id, cycleStart, amount, createdById: user.id, updatedById: user.id },
    });
  revalidatePath('/', 'layout');
}
