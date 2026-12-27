'use server';

import { revalidatePath } from 'next/cache';

import { z } from 'zod';

import { requireUserDb } from '@/prisma/data/session';
import { type ViewerTransaction, getTransaction } from '@/prisma/data/transaction';
import { withDeleted } from '@/prisma/extensions/soft-delete-audit';
import type { Prisma, Transaction, TransactionSplit } from '@/prisma/generated/client';

import { type ErrorType, isErrorType, parseInput } from '@/lib/action';
import { db } from '@/lib/db';
import { type TransactionInput, transactionSchema } from '@/lib/validations';

/**
 * Check the input against the database.
 * @param userId - The signed-in user.
 * @param input - The parsed transaction.
 * @param existing - The stored transaction on an edit, otherwise null.
 * @returns The data to save, or an error.
 */
async function checkTransaction(
  userId: string,
  input: TransactionInput,
  existing: Prisma.TransactionGetPayload<{ include: { splits: { include: { categories: true } } } }> | null,
) {
  const self = await db.person.findFirst({ where: { userId, linkedUserId: userId } });
  if (!self) throw new Error(`User ${userId} has no self-Person`);

  const { splits, ...fields } = input;
  const { type, currency, vendorId, cardId, accountId, toAmount } = fields;
  const paidById = fields.paidById ?? self.id;
  let { toAccountId } = fields;

  if (vendorId) {
    const vendor = await db.vendor.findFirst({
      where: { id: vendorId, userId, ...(existing?.vendorId === vendorId && withDeleted) },
    });
    if (!vendor) return { error: 'That vendor could not be found.' };
  }

  // Deleted people and categories are only accepted where the transaction already uses them.
  const people = await db.person.findMany({
    where: { id: { in: [paidById, ...splits.map((split) => split.personId)] }, userId, ...withDeleted },
  });
  const payer = people.find((person) => person.id === paidById);
  if (
    !payer ||
    (payer.deletedAt && existing?.paidById !== paidById) ||
    !splits.every(({ personId }) =>
      people.some(
        (p) => p.id === personId && (!p.deletedAt || existing?.splits.some((split) => split.personId === personId)),
      ),
    )
  )
    return { error: 'That person could not be found.' };

  const categories = await db.category.findMany({
    where: { id: { in: splits.flatMap((split) => split.categoryIds) }, userId, ...withDeleted },
  });
  const categoriesAvailable = splits.every((split) =>
    split.categoryIds.every((categoryId) =>
      categories.some(
        (category) =>
          category.id === categoryId &&
          (!category.deletedAt ||
            existing?.splits.some(
              (s) =>
                s.id === split.id && s.personId === split.personId && s.categories.some((c) => c.id === categoryId),
            )),
      ),
    ),
  );
  if (!categoriesAvailable) return { error: 'That category could not be found.' };

  if (payer.linkedUserId && !payer.unlinkedAt && payer.linkedUserId !== userId)
    return { error: 'Only they can record what they paid, because you are linked.' };
  if (paidById !== self.id && (cardId || accountId)) return { error: 'Only choose a card or account when you paid.' };

  if (type === 'SETTLEMENT' && splits[0].personId !== self.id) {
    if (paidById !== self.id) return { error: 'A payback must be to or from you.' };
    if (toAccountId) return { error: 'Only the receiver can choose the account it went into.' };
    // The receiver's account stays as long as the payback still reaches them in the same currency.
    toAccountId =
      existing?.type === 'SETTLEMENT' &&
      existing.splits[0]?.personId === splits[0].personId &&
      existing.currency === currency
        ? existing.toAccountId
        : null;
  }

  const card = cardId
    ? await db.card.findFirst({ where: { id: cardId, userId, ...(existing?.cardId === cardId && withDeleted) } })
    : null;
  if (cardId && !card) return { error: 'That card could not be found.' };

  const account = accountId
    ? await db.account.findFirst({
        where: { id: accountId, userId, ...(existing?.accountId === accountId && withDeleted) },
      })
    : null;
  if (accountId && !account) return { error: 'That account could not be found.' };
  if (account && account.currency !== currency) return { error: 'The currency must match the card or account.' };

  // A settlement for someone else keeps their account, which is not the user's to look up.
  const toAccount =
    toAccountId && (type !== 'SETTLEMENT' || splits[0].personId === self.id)
      ? await db.account.findFirst({
          where: { id: toAccountId, userId, ...(existing?.toAccountId === toAccountId && withDeleted) },
        })
      : undefined;
  if (toAccount === null) return { error: 'That account could not be found.' };

  if (type === 'TRANSFER' || type === 'ADJUSTMENT') {
    if (card && card.type !== 'CREDIT') return { error: 'Choose a credit card.' };
  } else if (card) {
    // A card can be edited later, so an untouched combination is not checked against it again.
    const unchanged =
      existing &&
      existing.type !== 'TRANSFER' &&
      existing.type !== 'ADJUSTMENT' &&
      existing.cardId === cardId &&
      existing.accountId === accountId &&
      existing.currency === currency;
    if (!unchanged && card.accountId !== accountId) return { error: 'That card is not linked to that account.' };
    if (!unchanged && card.currency !== currency) return { error: 'The currency must match the card or account.' };
  }

  if (
    (type === 'ADJUSTMENT' && card && card.currency !== currency) ||
    (type === 'SETTLEMENT' && toAccount && toAccount.currency !== currency)
  )
    return { error: 'The currency must match the card or account.' };
  if (type === 'TRANSFER') {
    const converts = (toAccount ?? card)?.currency !== currency;
    if (converts && toAmount === null) return { error: 'Enter the amount received.' };
    if (!converts && toAmount !== null) return { error: 'Leave the amount received empty when the currencies match.' };
  }

  return { data: { ...fields, paidById, toAccountId, transactionDate: new Date(fields.transactionDate) }, splits };
}

/**
 * Records a transaction and its splits, owned by the signed-in user.
 *
 * @param input - Untrusted transaction payload.
 * @returns The new transaction, or an `ErrorType` for expected failures.
 */
export async function createTransaction(input: TransactionInput): Promise<Transaction | ErrorType> {
  const { user, db: userDb } = await requireUserDb();
  const parsed = parseInput(transactionSchema, input);
  if (isErrorType(parsed)) return parsed;

  const checked = await checkTransaction(user.id, parsed, null);
  if (isErrorType(checked)) return checked;

  const transaction = await userDb.transaction.create({
    data: {
      ...checked.data,
      userId: user.id,
      createdById: user.id,
      updatedById: user.id,
      splits: {
        create: checked.splits.map(({ personId, amount, description, categoryIds }) => ({
          personId,
          amount,
          description,
          createdById: user.id,
          updatedById: user.id,
          categories: { connect: categoryIds.map((id) => ({ id })) },
        })),
      },
    },
  });
  revalidatePath('/', 'layout');
  return transaction;
}

/**
 * Updates a transaction owned by the signed-in user, keeping what linked people set on their splits.
 *
 * @param id - The transaction id to update.
 * @param input - Untrusted transaction payload.
 * @returns The updated transaction, or an `ErrorType` for expected failures.
 */
export async function updateTransaction(
  id: string,
  input: TransactionInput,
): Promise<Omit<Transaction, 'toAccountId'> | ErrorType> {
  const { user, db: userDb } = await requireUserDb();
  if (!z.uuid().safeParse(id).success) return { error: 'That transaction could not be found.' };

  const existing = await userDb.transaction.findFirst({
    where: { id, userId: user.id },
    include: { splits: { include: { categories: { where: { userId: user.id } } } } },
  });
  if (!existing) return { error: 'That transaction could not be found.' };

  const parsed = parseInput(transactionSchema, input);
  if (isErrorType(parsed)) return parsed;

  const checked = await checkTransaction(user.id, parsed, existing);
  if (isErrorType(checked)) return checked;

  const matches = checked.splits.map((split) => ({
    ...split,
    stored: existing.splits.find((s) => s.id === split.id && s.personId === split.personId),
  }));

  const transaction = await userDb.transaction.update({
    where: { id, userId: user.id },
    // The receiver's account is not the recorder's to see.
    omit: { toAccountId: true },
    data: {
      ...checked.data,
      updatedById: user.id,
      splits: {
        create: matches
          .filter(({ stored }) => !stored)
          .map(({ personId, amount, description, categoryIds }) => ({
            personId,
            amount,
            description,
            createdById: user.id,
            updatedById: user.id,
            categories: { connect: categoryIds.map((categoryId) => ({ id: categoryId })) },
          })),
        update: matches.flatMap(({ stored, amount, description, categoryIds }) =>
          stored
            ? {
                where: { id: stored.id },
                data: {
                  amount,
                  description,
                  updatedById: user.id,
                  categories: {
                    connect: categoryIds.map((categoryId) => ({ id: categoryId })),
                    disconnect: stored.categories
                      .filter((category) => !categoryIds.includes(category.id))
                      .map(({ id }) => ({ id })),
                  },
                },
              }
            : [],
        ),
        updateMany: {
          where: {
            id: { in: existing.splits.filter((s) => !matches.some(({ stored }) => stored === s)).map((s) => s.id) },
          },
          data: { deletedAt: new Date(), deletedById: user.id },
        },
      },
    },
  });
  revalidatePath('/', 'layout');
  return transaction;
}

/**
 * Soft-deletes a transaction owned by the signed-in user, along with its splits.
 *
 * @param id - The transaction id to delete.
 * @returns The deleted transaction, or an `ErrorType` for expected failures.
 */
export async function deleteTransaction(id: string): Promise<Omit<Transaction, 'toAccountId'> | ErrorType> {
  const { user, db: userDb } = await requireUserDb();
  if (!z.uuid().safeParse(id).success) return { error: 'That transaction could not be found.' };

  const existing = await userDb.transaction.findFirst({ where: { id, userId: user.id } });
  if (!existing) return { error: 'That transaction could not be found.' };

  const transaction = await userDb.transaction.delete({ where: { id }, omit: { toAccountId: true } });
  revalidatePath('/', 'layout');
  return transaction;
}

/**
 * Sets the signed-in user's own categories on a split that belongs to them.
 *
 * @param splitId - The split to categorize.
 * @param categoryIds - The user's categories the split should have.
 * @returns The updated split, or an `ErrorType` for expected failures.
 */
export async function setSplitCategories(
  splitId: string,
  categoryIds: string[],
): Promise<TransactionSplit | ErrorType> {
  const { user, db: userDb } = await requireUserDb();
  if (!z.uuid().safeParse(splitId).success) return { error: 'That split could not be found.' };
  const parsed = parseInput(z.array(z.uuid('Choose a category.')), categoryIds);
  if (isErrorType(parsed)) return parsed;

  const split = await userDb.transactionSplit.findFirst({
    where: { id: splitId, person: { linkedUserId: user.id, unlinkedAt: null }, transaction: { deletedAt: null } },
    include: { categories: { where: { userId: user.id } } },
  });
  if (!split) return { error: 'That split could not be found.' };

  const categories = await userDb.category.findMany({ where: { id: { in: parsed }, userId: user.id, ...withDeleted } });
  if (
    !parsed.every((id) =>
      categories.some((c) => c.id === id && (!c.deletedAt || split.categories.some((used) => used.id === id))),
    )
  )
    return { error: 'That category could not be found.' };

  const updated = await userDb.transactionSplit.update({
    where: { id: splitId },
    data: {
      updatedById: user.id,
      categories: {
        connect: parsed.map((id) => ({ id })),
        disconnect: split.categories.filter((category) => !parsed.includes(category.id)).map(({ id }) => ({ id })),
      },
    },
  });
  revalidatePath('/', 'layout');
  return updated;
}

/**
 * Sets the account a payback landed in, for the signed-in user as its receiver.
 *
 * @param id - The settlement transaction's id.
 * @param accountId - The user's account, or `null` to clear it.
 * @returns The updated transaction as the user may see it, or an `ErrorType` for expected failures.
 */
export async function setSettlementAccount(
  id: string,
  accountId: string | null,
): Promise<ViewerTransaction | ErrorType> {
  const { user, db: userDb } = await requireUserDb();
  if (!z.uuid().safeParse(id).success) return { error: 'That transaction could not be found.' };
  if (accountId !== null && !z.uuid().safeParse(accountId).success)
    return { error: 'That account could not be found.' };

  const transaction = await userDb.transaction.findFirst({
    where: { id, type: 'SETTLEMENT', splits: { some: { person: { linkedUserId: user.id, unlinkedAt: null } } } },
  });
  if (!transaction) return { error: 'That transaction could not be found.' };

  if (accountId) {
    const account = await userDb.account.findFirst({
      where: { id: accountId, userId: user.id, ...(transaction.toAccountId === accountId && withDeleted) },
    });
    if (!account) return { error: 'That account could not be found.' };
    if (account.currency !== transaction.currency) return { error: 'The currency must match the card or account.' };
  }

  await userDb.transaction.update({ where: { id }, data: { toAccountId: accountId, updatedById: user.id } });
  revalidatePath('/', 'layout');
  // The owner's private fields are not the receiver's to see.
  return (await getTransaction(user.id, id))!;
}
