'use server';

import { revalidatePath } from 'next/cache';

import { z } from 'zod';

import { requireUserDb } from '@/prisma/data/session';
import type { Account } from '@/prisma/generated/client';

import type { ErrorType } from '@/lib/action';
import { isErrorType, parseInput } from '@/lib/action';
import type { AccountInput } from '@/lib/validations';
import { accountSchema } from '@/lib/validations';

/**
 * Creates a new account for the signed-in user.
 *
 * @param input - The untrusted input containing `name` and `currency`.
 * @returns An error, or the new account.
 */
export async function createAccount(input: AccountInput): Promise<ErrorType | Account> {
  const { user, db } = await requireUserDb();

  const parsed = parseInput(accountSchema, input);
  if (isErrorType(parsed)) return parsed;

  const { name, currency } = parsed;
  const account = await db.account.create({
    data: { userId: user.id, name, currency, createdById: user.id, updatedById: user.id },
  });

  revalidatePath('/', 'layout');
  return account;
}

/**
 * Updates the name of an account owned by the signed-in user. Currency is not editable.
 *
 * @param id - The account id to update.
 * @param input - The untrusted input; only `name` is applied.
 * @returns An error, or the updated account.
 */
export async function updateAccount(id: string, input: AccountInput): Promise<ErrorType | Account> {
  const { user, db } = await requireUserDb();

  if (!z.uuid().safeParse(id).success) return { error: 'That account could not be found.' };

  const parsed = parseInput(accountSchema, input);
  if (isErrorType(parsed)) return parsed;

  const existing = await db.account.findFirst({ where: { id, userId: user.id }, select: { id: true } });
  if (!existing) return { error: 'That account could not be found.' };

  const account = await db.account.update({ where: { id }, data: { name: parsed.name, updatedById: user.id } });

  revalidatePath('/', 'layout');
  return account;
}

/**
 * Soft-deletes an account owned by the signed-in user.
 *
 * @param id - The account id to delete.
 * @returns An error, or the deleted account.
 */
export async function deleteAccount(id: string): Promise<ErrorType | Account> {
  const { user, db } = await requireUserDb();

  if (!z.uuid().safeParse(id).success) return { error: 'That account could not be found.' };

  const existing = await db.account.findFirst({ where: { id, userId: user.id }, select: { id: true } });
  if (!existing) return { error: 'That account could not be found.' };

  const account = await db.account.delete({ where: { id } });
  revalidatePath('/', 'layout');
  return account;
}
