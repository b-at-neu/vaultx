'use server';

import { revalidatePath } from 'next/cache';

import { z } from 'zod';

import { requireUserDb } from '@/prisma/data/session';

import { type ErrorType, isErrorType, parseInput } from '@/lib/action';
import type { AppDb } from '@/lib/db';
import { cardSchema } from '@/lib/validations';
import type { CardInput } from '@/lib/validations';

type ResolvedColumns = { currency: string; accountId: string | null };

async function resolveColumns(db: AppDb, userId: string, parsed: CardInput): Promise<ResolvedColumns | ErrorType> {
  if (parsed.type === 'CREDIT') return { currency: parsed.currency, accountId: null };
  const account = await db.account.findFirst({ where: { id: parsed.accountId, userId }, select: { currency: true } });
  if (!account) return { error: 'That account could not be found.' };
  return { currency: account.currency, accountId: parsed.accountId };
}

/**
 * Creates a new card for the signed-in user.
 *
 * @param input - Untrusted card payload (CREDIT or DEBIT discriminated union).
 * @returns The new card's id, or an `ErrorType` for expected failures.
 */
export async function createCard(input: unknown): Promise<{ id: string } | ErrorType> {
  const { user, db } = await requireUserDb();
  const parsed = parseInput(cardSchema, input);
  if (isErrorType(parsed)) return parsed;
  const columns = await resolveColumns(db, user.id, parsed);
  if (isErrorType(columns)) return columns;
  const card = await db.card.create({
    data: {
      userId: user.id,
      type: parsed.type,
      name: parsed.name,
      currency: columns.currency,
      accountId: columns.accountId,
      createdById: user.id,
      updatedById: user.id,
    },
    select: { id: true },
  });
  revalidatePath('/', 'layout');
  return { id: card.id };
}

/**
 * Updates an existing card owned by the signed-in user.
 *
 * @param id - The card id to update.
 * @param input - Untrusted card payload (CREDIT or DEBIT discriminated union).
 * @returns Nothing on success, or an `ErrorType` for expected failures.
 */
export async function updateCard(id: string, input: unknown): Promise<ErrorType | void> {
  const { user, db } = await requireUserDb();
  if (!z.uuid().safeParse(id).success) return { error: 'That card could not be found.' };
  const parsed = parseInput(cardSchema, input);
  if (isErrorType(parsed)) return parsed;
  const existing = await db.card.findFirst({ where: { id, userId: user.id }, select: { id: true } });
  if (!existing) return { error: 'That card could not be found.' };
  const columns = await resolveColumns(db, user.id, parsed);
  if (isErrorType(columns)) return columns;
  await db.card.update({
    where: { id },
    data: {
      type: parsed.type,
      name: parsed.name,
      currency: columns.currency,
      accountId: columns.accountId,
      updatedById: user.id,
    },
  });
  revalidatePath('/', 'layout');
}

/**
 * Soft-deletes a card owned by the signed-in user.
 *
 * @param id - The card id to delete.
 * @returns Nothing on success, or an `ErrorType` for expected failures.
 */
export async function deleteCard(id: string): Promise<ErrorType | void> {
  const { user, db } = await requireUserDb();
  if (!z.uuid().safeParse(id).success) return { error: 'That card could not be found.' };
  const { count } = await db.card.deleteMany({ where: { id, userId: user.id } });
  if (count === 0) return { error: 'That card could not be found.' };
  revalidatePath('/', 'layout');
}
