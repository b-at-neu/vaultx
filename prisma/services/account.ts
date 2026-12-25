'use server';

import { revalidatePath } from 'next/cache';

import { requireUserDb } from '@/prisma/data/session';

import type { ErrorType } from '@/lib/action';
import { isErrorType, parseInput } from '@/lib/action';
import { accountIdSchema, createAccountSchema, updateAccountSchema } from '@/lib/validations';

/**
 * Creates a new account for the signed-in user.
 *
 * @param input - The untrusted input containing `name` and `currency`.
 * @returns An error, or the new account's `id` on success.
 */
export async function createAccount(input: unknown): Promise<ErrorType | { id: string }> {
  const { user, db } = await requireUserDb();

  const parsed = parseInput(createAccountSchema, input);
  if (isErrorType(parsed)) return parsed;

  const { name, currency } = parsed;
  const { id } = await db.account.create({
    data: { userId: user.id, name, currency, createdById: user.id, updatedById: user.id },
    select: { id: true },
  });

  revalidatePath('/accounts');
  return { id };
}

/**
 * Updates the name of an account owned by the signed-in user.
 *
 * @param input - The untrusted input containing `id` and `name`.
 * @returns An error, or nothing on success.
 */
export async function updateAccount(input: unknown): Promise<ErrorType | void> {
  const { user, db } = await requireUserDb();

  const parsed = parseInput(updateAccountSchema, input);
  if (isErrorType(parsed)) return parsed;

  const { id, name } = parsed;
  const { count } = await db.account.updateMany({
    where: { id, userId: user.id },
    data: { name, updatedById: user.id },
  });

  if (count === 0) return { error: 'Account not found.' };
  revalidatePath('/accounts');
}

/**
 * Soft-deletes an account owned by the signed-in user.
 *
 * @param id - The account id to delete.
 * @returns An error, or nothing on success.
 */
export async function deleteAccount(id: unknown): Promise<ErrorType | void> {
  const { user, db } = await requireUserDb();

  const parsed = parseInput(accountIdSchema, id);
  if (isErrorType(parsed)) return parsed;

  const { count } = await db.account.deleteMany({ where: { id: parsed, userId: user.id } });

  if (count === 0) return { error: 'Account not found.' };
  revalidatePath('/accounts');
}
