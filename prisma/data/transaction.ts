import 'server-only';

import { cache } from 'react';

import type { Prisma, TransactionType } from '@/prisma/generated/client';

import { db } from '@/lib/db';
import { totalByCurrency } from '@/lib/money';
import { monthRange } from '@/lib/utils';

/**
 * The only place that decides what a viewer may see: every private field has to be overridden here.
 *
 * @param row - The transaction with its relations.
 * @param userId - The id of the viewing user.
 * @returns The transaction with everything the viewer may not see removed.
 */
export function toViewerTransaction(
  row: Prisma.TransactionGetPayload<{
    include: {
      paidBy: true;
      vendor: true;
      card: true;
      account: true;
      toAccount: true;
      recurringPayment: true;
      splits: { include: { person: true; categories: true } };
    };
  }>,
  userId: string,
) {
  const isOwner = row.userId === userId;
  const isViewer = (person: { linkedUserId: string | null; unlinkedAt: Date | null }) =>
    person.linkedUserId === userId && !person.unlinkedAt;
  const own = <T extends { userId: string }>(record: T | null) => (record?.userId === userId ? record : null);
  const card = own(row.card);
  const account = own(row.account);
  const toAccount = own(row.toAccount);

  return {
    ...row,
    isOwner,
    paidBy: {
      id: row.paidBy.id,
      name: row.paidBy.name,
      isYou: isViewer(row.paidBy),
      isLinked: !!row.paidBy.linkedUserId && !row.paidBy.unlinkedAt,
    },
    splits: row.splits
      .filter((split) => isOwner || isViewer(split.person))
      .map((split) => ({
        ...split,
        person: { id: split.person.id, name: split.person.name },
        isYou: isViewer(split.person),
        isLinked: !!split.person.linkedUserId && !split.person.unlinkedAt,
        categories: split.categories.filter((category) => category.userId === userId),
      })),
    card,
    cardId: card?.id ?? null,
    account,
    accountId: account?.id ?? null,
    toAccount,
    toAccountId: toAccount?.id ?? null,
    ...(!isOwner && {
      vendor: null,
      vendorId: null,
      notes: null,
      metadata: null,
      merchantAmount: null,
      merchantCurrency: null,
      toAmount: null,
    }),
    // A deleted schedule keeps its link to past payments, which no longer repeat.
    ...((!isOwner || row.recurringPayment?.deletedAt) && { recurringPayment: null, recurringPaymentId: null }),
  };
}

/** A transaction from {@link listTransactions}. */
export type ViewerTransaction = Awaited<ReturnType<typeof listTransactions>>[number];

/**
 * Lists the transactions a user can see: their own, and others' with a split for them.
 *
 * @param userId - The id of the viewing user.
 * @param filters - Optional search text, type tab, `YYYY-MM` month, card or account id, and result limit.
 * @returns The transactions, newest first, with private fields hidden.
 */
export async function listTransactions(
  userId: string,
  {
    search,
    type,
    month,
    cardOrAccountId,
    limit,
  }: {
    search?: string;
    type?: 'spending' | 'income' | 'transfers' | 'shared';
    month?: string;
    cardOrAccountId?: string;
    limit?: number;
  } = {},
) {
  const filters: Prisma.TransactionWhereInput[] = [
    { OR: [{ userId }, { splits: { some: { person: { linkedUserId: userId, unlinkedAt: null } } } }] },
  ];

  if (search) {
    const contains = { contains: search, mode: 'insensitive' as const };
    filters.push({
      OR: [{ description: contains }, { vendor: { userId, name: contains } }, { userId, notes: contains }],
    });
  }
  if (type) {
    const someoneElse = { OR: [{ linkedUserId: null }, { linkedUserId: { not: userId } }] };
    const types: Record<'spending' | 'income' | 'transfers', TransactionType[]> = {
      spending: ['EXPENSE', 'REFUND'],
      income: ['INCOME'],
      transfers: ['TRANSFER', 'ADJUSTMENT'],
    };
    filters.push(
      type === 'shared'
        ? { OR: [{ userId: { not: userId } }, { paidBy: someoneElse }, { splits: { some: { person: someoneElse } } }] }
        : { type: { in: types[type] } },
    );
  }
  if (month) filters.push({ transactionDate: monthRange(month) });
  if (cardOrAccountId) {
    const owned = { id: cardOrAccountId, userId };
    filters.push({ OR: [{ card: owned }, { account: owned }, { toAccount: owned }] });
  }

  return (
    await db.transaction.findMany({
      where: { AND: filters },
      include: {
        paidBy: true,
        vendor: true,
        card: true,
        account: true,
        toAccount: true,
        recurringPayment: true,
        splits: { include: { person: true, categories: true }, orderBy: { id: 'asc' } },
      },
      orderBy: [{ transactionDate: 'desc' }, { id: 'desc' }],
      take: limit,
    })
  ).map((row) => toViewerTransaction(row, userId));
}

/**
 * Gets one transaction as the user is allowed to see it.
 *
 * @param userId - The id of the viewing user.
 * @param id - The id of the transaction.
 * @returns The transaction, or null when it is missing, deleted or not visible to the user.
 */
export async function getTransaction(userId: string, id: string) {
  const row = await db.transaction.findFirst({
    where: { id, OR: [{ userId }, { splits: { some: { person: { linkedUserId: userId, unlinkedAt: null } } } }] },
    include: {
      paidBy: true,
      vendor: true,
      card: true,
      account: true,
      toAccount: true,
      recurringPayment: true,
      splits: { include: { person: true, categories: true }, orderBy: { id: 'asc' } },
    },
  });
  return row && toViewerTransaction(row, userId);
}

/**
 * Lists what a user can choose from when recording a transaction.
 *
 * @param userId - The id of the user.
 * @returns The user's own person id, other people, usable cards, accounts, categories and vendors, ordered by name.
 */
export const getTransactionOptions = cache(async (userId: string) => {
  const orderBy = { name: 'asc' } as const;
  const [people, cards, accounts, categories, vendors] = await Promise.all([
    db.person.findMany({ where: { userId }, orderBy }),
    // A debit card whose account was deleted can't be saved.
    db.card.findMany({ where: { userId, OR: [{ type: 'CREDIT' }, { account: { deletedAt: null } }] }, orderBy }),
    db.account.findMany({ where: { userId }, orderBy }),
    db.category.findMany({ where: { userId }, orderBy }),
    db.vendor.findMany({ where: { userId }, orderBy }),
  ]);

  const self = people.find((person) => person.linkedUserId === userId);
  if (!self) throw new Error(`User ${userId} has no self-Person`);

  return {
    selfId: self.id,
    people: people
      .filter((person) => person !== self)
      .map(({ id, name, linkedUserId, unlinkedAt }) => ({ id, name, isLinked: !!linkedUserId && !unlinkedAt })),
    cards,
    accounts,
    categories,
    vendors,
  };
});

/** The choices from {@link getTransactionOptions}. */
export type TransactionOptions = Awaited<ReturnType<typeof getTransactionOptions>>;

/**
 * Totals a user's spending in a month from their splits, expenses minus refunds.
 *
 * @param userId - The id of the user.
 * @param month - The month as `YYYY-MM`.
 * @returns The totals per currency, ordered by currency, in minor units.
 */
export async function getSpending(userId: string, month: string) {
  const splits = await db.transactionSplit.findMany({
    where: {
      person: { linkedUserId: userId, unlinkedAt: null },
      // To-one relations are not soft-delete filtered automatically.
      transaction: { deletedAt: null, type: { in: ['EXPENSE', 'REFUND'] }, transactionDate: monthRange(month) },
    },
    include: { transaction: true },
  });

  return totalByCurrency(
    splits.map(({ amount, transaction }) => ({
      currency: transaction.currency,
      amount: transaction.type === 'REFUND' ? -amount : amount,
    })),
  );
}
