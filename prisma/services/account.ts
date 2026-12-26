'use server';

import { revalidatePath } from 'next/cache';

import { requireUserDb } from '@/prisma/data/session';

import type { ErrorType } from '@/lib/action';
import { isErrorType, parseInput } from '@/lib/action';
import type { AccountInput } from '@/lib/validations';
import { accountIdSchema, accountSchema } from '@/lib/validations';

/**
 * Creates a new account for the signed-in user.
 *
 * @param input - The untrusted input containing `name` and `currency`.
 * @returns An error, or the new account's `id` on success.
 */
export async function createAccount(input: AccountInput): Promise<ErrorType | { id: string }> {
  const { user, db } = await requireUserDb();

  const parsed = parseInput(accountSchema, input);
  if (isErrorType(parsed)) return parsed;

  const { name, currency } = parsed;
  const { id } = await db.account.create({
    data: { userId: user.id, name, currency, createdById: user.id, updatedById: user.id },
    select: { id: true },
  });

  revalidatePath('/', 'layout');
  return { id };
}

/**
 * Updates the name of an account owned by the signed-in user. Currency is not editable.
 *
 * @param id - The account id to update.
 * @param input - The untrusted input; only `name` is applied.
 * @returns An error, or the updated account on success.
 */
export async function updateAccount(
  id: string,
  input: AccountInput,
): Promise<ErrorType | { id: string; name: string; currency: string }> {
  const { user, db } = await requireUserDb();

  const idParsed = parseInput(accountIdSchema, id);
  if (isErrorType(idParsed)) return idParsed;

  const parsed = parseInput(accountSchema, input);
  if (isErrorType(parsed)) return parsed;

  const account = await db.account.findFirst({ where: { id: idParsed, userId: user.id }, select: { id: true } });
  if (!account) return { error: 'Account not found.' };

  const updated = await db.account.update({
    where: { id: idParsed },
    data: { name: parsed.name, updatedById: user.id },
    select: { id: true, name: true, currency: true },
  });

  revalidatePath('/', 'layout');
  return updated;
}

/**
 * Soft-deletes an account owned by the signed-in user.
 *
 * @param id - The account id to delete.
 * @returns An error, or nothing on success.
 */
export async function deleteAccount(id: string): Promise<ErrorType | void> {
  const { user, db } = await requireUserDb();

  const parsed = parseInput(accountIdSchema, id);
  if (isErrorType(parsed)) return parsed;

  const { count } = await db.account.deleteMany({ where: { id: parsed, userId: user.id } });

  if (count === 0) return { error: 'Account not found.' };
  revalidatePath('/', 'layout');
}
