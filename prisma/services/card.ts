'use server';

import { revalidatePath } from 'next/cache';

import { z } from 'zod';

import { requireUserDb } from '@/prisma/data/session';
import type { Card } from '@/prisma/generated/client';

import { type ErrorType, isErrorType, parseInput } from '@/lib/action';
import { type CardInput, cardSchema } from '@/lib/validations';

/**
 * Creates a new card for the signed-in user.
 *
 * @param input - Untrusted card payload (CREDIT or DEBIT discriminated union).
 * @returns The new card, or an `ErrorType` for expected failures.
 */
export async function createCard(input: CardInput): Promise<Card | ErrorType> {
  const { user, db } = await requireUserDb();
  const parsed = parseInput(cardSchema, input);
  if (isErrorType(parsed)) return parsed;

  let currency: string;
  let accountId: string | null;
  if (parsed.type === 'CREDIT') {
    currency = parsed.currency;
    accountId = null;
  } else {
    const account = await db.account.findFirst({
      where: { id: parsed.accountId, userId: user.id },
      select: { currency: true },
    });
    if (!account) return { error: 'That account could not be found.' };
    currency = account.currency;
    accountId = parsed.accountId;
  }

  const card = await db.card.create({
    data: {
      userId: user.id,
      type: parsed.type,
      name: parsed.name,
      currency,
      accountId,
      createdById: user.id,
      updatedById: user.id,
    },
  });
  revalidatePath('/', 'layout');
  return card;
}

/**
 * Updates an existing card owned by the signed-in user.
 *
 * @param id - The card id to update.
 * @param input - Untrusted card payload (CREDIT or DEBIT discriminated union).
 * @returns The updated card, or an `ErrorType` for expected failures.
 */
export async function updateCard(id: string, input: CardInput): Promise<Card | ErrorType> {
  const { user, db } = await requireUserDb();
  if (!z.uuid().safeParse(id).success) return { error: 'That card could not be found.' };

  const parsed = parseInput(cardSchema, input);
  if (isErrorType(parsed)) return parsed;

  const existing = await db.card.findFirst({ where: { id, userId: user.id }, select: { id: true } });
  if (!existing) return { error: 'That card could not be found.' };

  let currency: string;
  let accountId: string | null;
  if (parsed.type === 'CREDIT') {
    currency = parsed.currency;
    accountId = null;
  } else {
    const account = await db.account.findFirst({
      where: { id: parsed.accountId, userId: user.id },
      select: { currency: true },
    });
    if (!account) return { error: 'That account could not be found.' };
    currency = account.currency;
    accountId = parsed.accountId;
  }

  const card = await db.card.update({
    where: { id },
    data: { type: parsed.type, name: parsed.name, currency, accountId, updatedById: user.id },
  });
  revalidatePath('/', 'layout');
  return card;
}

/**
 * Soft-deletes a card owned by the signed-in user.
 *
 * @param id - The card id to delete.
 * @returns The deleted card, or an `ErrorType` for expected failures.
 */
export async function deleteCard(id: string): Promise<Card | ErrorType> {
  const { user, db } = await requireUserDb();
  if (!z.uuid().safeParse(id).success) return { error: 'That card could not be found.' };

  const existing = await db.card.findFirst({ where: { id, userId: user.id }, select: { id: true } });
  if (!existing) return { error: 'That card could not be found.' };

  const card = await db.card.delete({ where: { id } });
  revalidatePath('/', 'layout');
  return card;
}
