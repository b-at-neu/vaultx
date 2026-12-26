import 'server-only';

import type { Prisma, TransactionType } from '@/prisma/generated/client';

import { db } from '@/lib/db';
import { monthRange } from '@/lib/utils';

/**
 * The only place that decides what a viewer may see: every private field has to be overridden here.
 *
 * @param row - The transaction with its relations.
 * @param userId - The id of the viewing user.
 * @returns The transaction with everything the viewer may not see removed.
 */
function toViewerTransaction(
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
    paidBy: { id: row.paidBy.id, name: row.paidBy.name, isYou: isViewer(row.paidBy) },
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
      recurringPayment: null,
      recurringPaymentId: null,
    }),
  };
}

/** A transaction from {@link listTransactions}. */
export type ViewerTransaction = Awaited<ReturnType<typeof listTransactions>>[number];

/**
 * Lists the transactions a user can see: their own, and others' with a split for them.
 *
 * @param userId - The id of the viewing user.
 * @param filters - Optional search text, type tab, `YYYY-MM` month, and card or account id.
 * @returns The transactions, newest first, with private fields hidden.
 */
export async function listTransactions(
  userId: string,
  {
    search,
    type,
    month,
    cardOrAccountId,
  }: {
    search?: string;
    type?: 'spending' | 'income' | 'transfers' | 'shared';
    month?: string;
    cardOrAccountId?: string;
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

  const totals = new Map<string, number>();
  for (const { amount, transaction } of splits)
    totals.set(
      transaction.currency,
      (totals.get(transaction.currency) ?? 0) + (transaction.type === 'REFUND' ? -amount : amount),
    );
  return [...totals]
    .map(([currency, amount]) => ({ currency, amount }))
    .sort((a, b) => a.currency.localeCompare(b.currency));
}
