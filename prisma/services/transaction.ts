'use server';

import { revalidatePath } from 'next/cache';

import { z } from 'zod';

import { requireUserDb } from '@/prisma/data/session';
import { withDeleted } from '@/prisma/extensions/soft-delete-audit';
import type { Prisma } from '@/prisma/generated/client';

import { type ErrorType, isErrorType, parseInput } from '@/lib/action';
import { db } from '@/lib/db';
import { type TransactionInput, transactionSchema } from '@/lib/validations';

type StoredTransaction = Prisma.TransactionGetPayload<{
  include: { splits: { include: { categories: { select: { id: true } } } } };
}>;

type Split = Extract<TransactionInput, { splits: unknown }>['splits'][number];

const transactionNotFound = { error: 'That transaction could not be found.' };
const splitNotFound = { error: 'That split could not be found.' };
const accountNotFound = { error: 'That account could not be found.' };
const currencyMismatch = { error: 'The currency must match the card or account.' };

/**
 * Every id must be one of the user's rows; a deleted row only counts where it is already used.
 * @param ids - The ids the input refers to.
 * @param found - The user's rows matching those ids.
 * @param used - The ids the transaction already uses.
 * @returns Whether every id may be used.
 */
const areAvailable = (ids: string[], found: { id: string; deletedAt: Date | null }[], used: (string | null)[]) =>
  ids.every((id) => found.some((row) => row.id === id && (!row.deletedAt || used.includes(id))));

/**
 * Build the create data for one split.
 * @param split - The validated split.
 * @param userId - The user creating it.
 * @returns The nested create data.
 */
const newSplit = ({ personId, amount, description, categoryIds }: Split, userId: string) => ({
  personId,
  amount,
  description,
  createdById: userId,
  updatedById: userId,
  categories: { connect: categoryIds.map((id) => ({ id })) },
});

/**
 * Check the input against the database.
 * @param userId - The signed-in user.
 * @param input - The parsed transaction.
 * @param existing - The stored transaction on an edit, otherwise null.
 * @returns The data to save, or an error.
 */
async function checkTransaction(userId: string, input: TransactionInput, existing: StoredTransaction | null) {
  const self = await db.person.findFirst({ where: { userId, linkedUserId: userId }, select: { id: true } });
  if (!self) throw new Error(`User ${userId} has no self-Person`);

  const defaults = {
    paidById: self.id,
    vendorId: null,
    cardId: null,
    accountId: null,
    toAccountId: null,
    toAmount: null,
    merchantAmount: null,
    merchantCurrency: null,
    splits: [],
  };
  const {
    splits,
    ...fields
  }: TransactionInput & {
    paidById: string;
    vendorId: string | null;
    cardId: string | null;
    accountId: string | null;
    toAccountId: string | null;
    toAmount: number | null;
    merchantAmount: number | null;
    merchantCurrency: string | null;
    splits: Split[];
  } = { ...defaults, ...input };
  const { type, currency, paidById, vendorId, cardId, accountId, toAmount } = fields;
  let { toAccountId } = fields;

  if (vendorId) {
    const vendor = await db.vendor.findFirst({
      where: { id: vendorId, userId, ...(existing?.vendorId === vendorId && withDeleted) },
      select: { id: true },
    });
    if (!vendor) return { error: 'That vendor could not be found.' };
  }

  const personIds = [paidById, ...splits.map((split) => split.personId)];
  const people = await db.person.findMany({
    where: { id: { in: personIds }, userId, ...withDeleted },
    select: { id: true, linkedUserId: true, unlinkedAt: true, deletedAt: true },
  });
  const usedPersonIds = existing?.splits.map((split) => split.personId) ?? [];
  if (
    !areAvailable([paidById], people, [existing?.paidById ?? null]) ||
    !areAvailable(personIds.slice(1), people, usedPersonIds)
  )
    return { error: 'That person could not be found.' };

  const categories = await db.category.findMany({
    where: { id: { in: splits.flatMap((split) => split.categoryIds) }, userId, ...withDeleted },
    select: { id: true, deletedAt: true },
  });
  const categoriesAvailable = splits.every((split) => {
    const stored = existing?.splits.find((s) => s.id === split.id && s.personId === split.personId);
    return areAvailable(split.categoryIds, categories, stored?.categories.map(({ id }) => id) ?? []);
  });
  if (!categoriesAvailable) return { error: 'That category could not be found.' };

  const payer = people.find((person) => person.id === paidById);
  if (payer?.linkedUserId && !payer.unlinkedAt && payer.linkedUserId !== userId)
    return { error: 'Only they can record what they paid, because you are linked.' };
  if (paidById !== self.id && (cardId || accountId)) return { error: 'Only choose a card or account when you paid.' };

  if (type === 'SETTLEMENT') {
    const receiverId = splits[0].personId;
    if (paidById !== self.id && receiverId !== self.id) return { error: 'A payback must be to or from you.' };
    if (receiverId !== self.id) {
      if (toAccountId) return { error: 'Only the receiver can choose the account it went into.' };
      const unchanged =
        existing?.type === 'SETTLEMENT' &&
        existing.splits[0]?.personId === receiverId &&
        existing.currency === currency;
      toAccountId = unchanged ? existing.toAccountId : null;
    }
  }

  const card = cardId
    ? await db.card.findFirst({
        where: { id: cardId, userId, ...(existing?.cardId === cardId && withDeleted) },
        select: { type: true, currency: true, accountId: true },
      })
    : null;
  if (cardId && !card) return { error: 'That card could not be found.' };

  const account = accountId
    ? await db.account.findFirst({
        where: { id: accountId, userId, ...(existing?.accountId === accountId && withDeleted) },
        select: { currency: true },
      })
    : null;
  if (accountId && !account) return accountNotFound;
  if (account && account.currency !== currency) return currencyMismatch;

  // A settlement for someone else keeps their account, which is not the user's to look up.
  const toAccount =
    toAccountId && (type !== 'SETTLEMENT' || splits[0].personId === self.id)
      ? await db.account.findFirst({
          where: { id: toAccountId, userId, ...(existing?.toAccountId === toAccountId && withDeleted) },
          select: { currency: true },
        })
      : undefined;
  if (toAccount === null) return accountNotFound;

  if (type === 'EXPENSE' || type === 'REFUND' || type === 'INCOME') {
    // A card can be edited later, so an untouched combination is not checked against it again.
    const unchanged =
      (existing?.type === 'EXPENSE' || existing?.type === 'REFUND' || existing?.type === 'INCOME') &&
      existing.cardId === cardId &&
      existing.accountId === accountId &&
      existing.currency === currency;
    if (card && !unchanged) {
      if (card.accountId !== accountId) return { error: 'That card is not linked to that account.' };
      if (card.currency !== currency) return currencyMismatch;
    }
  } else if (card && card.type !== 'CREDIT') return { error: 'Choose a credit card.' };

  if (type === 'ADJUSTMENT' && card && card.currency !== currency) return currencyMismatch;
  if (type === 'SETTLEMENT' && toAccount && toAccount.currency !== currency) return currencyMismatch;
  if (type === 'TRANSFER') {
    const destination = toAccount ?? card;
    if (destination?.currency !== currency) {
      if (toAmount === null) return { error: 'Enter the amount received.' };
    } else if (toAmount !== null) return { error: 'Leave the amount received empty when the currencies match.' };
  }

  return { data: { ...fields, toAccountId, transactionDate: new Date(fields.transactionDate) }, splits };
}

/**
 * Records a transaction and its splits, owned by the signed-in user.
 *
 * @param input - Untrusted transaction payload, discriminated by `type`.
 * @returns The new transaction's id, or an `ErrorType` for expected failures.
 */
export async function createTransaction(input: TransactionInput): Promise<{ id: string } | ErrorType> {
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
      splits: { create: checked.splits.map((split) => newSplit(split, user.id)) },
    },
    select: { id: true },
  });
  revalidatePath('/', 'layout');
  return { id: transaction.id };
}

/**
 * Updates a transaction owned by the signed-in user, keeping what linked people set on their splits.
 *
 * @param id - The transaction id to update.
 * @param input - Untrusted transaction payload, discriminated by `type`.
 * @returns Nothing on success, or an `ErrorType` for expected failures.
 */
export async function updateTransaction(id: string, input: TransactionInput): Promise<ErrorType | void> {
  const { user, db: userDb } = await requireUserDb();
  if (!z.uuid().safeParse(id).success) return transactionNotFound;

  const existing = await userDb.transaction.findFirst({
    where: { id, userId: user.id },
    include: { splits: { include: { categories: { where: { userId: user.id }, select: { id: true } } } } },
  });
  if (!existing) return transactionNotFound;

  const parsed = parseInput(transactionSchema, input);
  if (isErrorType(parsed)) return parsed;

  const checked = await checkTransaction(user.id, parsed, existing);
  if (isErrorType(checked)) return checked;

  const matches = checked.splits.map((split) => ({
    split,
    stored: existing.splits.find((s) => s.id === split.id && s.personId === split.personId),
  }));
  const keptIds = matches.flatMap(({ stored }) => stored?.id ?? []);

  await userDb.transaction.update({
    where: { id, userId: user.id },
    data: {
      ...checked.data,
      updatedById: user.id,
      splits: {
        create: matches.filter(({ stored }) => !stored).map(({ split }) => newSplit(split, user.id)),
        update: matches.flatMap(({ split, stored }) => {
          if (!stored) return [];
          const removed = stored.categories.filter((category) => !split.categoryIds.includes(category.id));
          return {
            where: { id: stored.id },
            data: {
              amount: split.amount,
              description: split.description,
              updatedById: user.id,
              categories: { connect: split.categoryIds.map((c) => ({ id: c })), disconnect: removed },
            },
          };
        }),
        updateMany: {
          where: { id: { in: existing.splits.map((s) => s.id).filter((splitId) => !keptIds.includes(splitId)) } },
          data: { deletedAt: new Date(), deletedById: user.id },
        },
      },
    },
  });
  revalidatePath('/', 'layout');
}

/**
 * Soft-deletes a transaction owned by the signed-in user, along with its splits.
 *
 * @param id - The transaction id to delete.
 * @returns Nothing on success, or an `ErrorType` for expected failures.
 */
export async function deleteTransaction(id: string): Promise<ErrorType | void> {
  const { user, db: userDb } = await requireUserDb();
  if (!z.uuid().safeParse(id).success) return transactionNotFound;

  const { count } = await userDb.transaction.deleteMany({ where: { id, userId: user.id } });
  if (count === 0) return transactionNotFound;
  revalidatePath('/', 'layout');
}

/**
 * Sets the signed-in user's own categories on a split that belongs to them.
 *
 * @param splitId - The split to categorize.
 * @param categoryIds - The user's categories the split should have.
 * @returns Nothing on success, or an `ErrorType` for expected failures.
 */
export async function setSplitCategories(splitId: string, categoryIds: string[]): Promise<ErrorType | void> {
  const { user, db: userDb } = await requireUserDb();
  if (!z.uuid().safeParse(splitId).success) return splitNotFound;
  const parsed = parseInput(z.array(z.uuid('Choose a category.')), categoryIds);
  if (isErrorType(parsed)) return parsed;

  const split = await userDb.transactionSplit.findFirst({
    where: { id: splitId, person: { linkedUserId: user.id, unlinkedAt: null }, transaction: { deletedAt: null } },
    select: { categories: { where: { userId: user.id }, select: { id: true } } },
  });
  if (!split) return splitNotFound;

  const categories = await userDb.category.findMany({
    where: { id: { in: parsed }, userId: user.id, ...withDeleted },
    select: { id: true, deletedAt: true },
  });
  const used = split.categories.map((category) => category.id);
  if (!areAvailable(parsed, categories, used)) return { error: 'That category could not be found.' };

  await userDb.transactionSplit.update({
    where: { id: splitId },
    data: {
      updatedById: user.id,
      categories: {
        connect: parsed.map((id) => ({ id })),
        disconnect: split.categories.filter((category) => !parsed.includes(category.id)),
      },
    },
  });
  revalidatePath('/', 'layout');
}

/**
 * Sets the account a payback landed in, for the signed-in user as its receiver.
 *
 * @param id - The settlement transaction's id.
 * @param accountId - The user's account, or `null` to clear it.
 * @returns Nothing on success, or an `ErrorType` for expected failures.
 */
export async function setSettlementAccount(id: string, accountId: string | null): Promise<ErrorType | void> {
  const { user, db: userDb } = await requireUserDb();
  if (!z.uuid().safeParse(id).success) return transactionNotFound;
  if (accountId !== null && !z.uuid().safeParse(accountId).success) return accountNotFound;

  const transaction = await userDb.transaction.findFirst({
    where: { id, type: 'SETTLEMENT', splits: { some: { person: { linkedUserId: user.id, unlinkedAt: null } } } },
    select: { currency: true, toAccountId: true },
  });
  if (!transaction) return transactionNotFound;

  if (accountId) {
    const account = await userDb.account.findFirst({
      where: { id: accountId, userId: user.id, ...(transaction.toAccountId === accountId && withDeleted) },
      select: { currency: true },
    });
    if (!account) return accountNotFound;
    if (account.currency !== transaction.currency) return currencyMismatch;
  }

  await userDb.transaction.update({ where: { id }, data: { toAccountId: accountId, updatedById: user.id } });
  revalidatePath('/', 'layout');
}
