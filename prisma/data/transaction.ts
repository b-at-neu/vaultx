import 'server-only';

import { getSplitFilterForUser, resolvePerson } from '@/prisma/data/person';
import type { Prisma, TransactionType } from '@/prisma/generated/client';

import { db } from '@/lib/db';

const personSelect = { id: true, name: true, linkedUserId: true, unlinkedAt: true };
const accountSelect = { id: true, name: true, userId: true };

const select = {
  id: true,
  userId: true,
  type: true,
  description: true,
  transactionDate: true,
  amount: true,
  currency: true,
  merchantAmount: true,
  merchantCurrency: true,
  toAmount: true,
  notes: true,
  paidBy: { select: personSelect },
  vendor: { select: { id: true, name: true } },
  card: { select: { id: true, name: true, type: true, userId: true } },
  account: { select: accountSelect },
  toAccount: { select: accountSelect },
  recurringPayment: { select: { interval: true, unit: true } },
  splits: {
    select: {
      id: true,
      amount: true,
      description: true,
      person: { select: personSelect },
      categories: { select: { id: true, name: true, userId: true } },
    },
    orderBy: { id: 'asc' },
  },
} satisfies Prisma.TransactionSelect;

/**
 * The only place that decides what a viewer may see: builds field by field, never spreads the row.
 *
 * @param row - The transaction as selected from the database.
 * @param userId - The id of the viewing user.
 * @returns The transaction with everything the viewer may not see removed.
 */
function toViewerTransaction(row: Prisma.TransactionGetPayload<{ select: typeof select }>, userId: string) {
  const isOwner = row.userId === userId;
  const isViewer = (person: Parameters<typeof resolvePerson>[0]) =>
    resolvePerson(person, row.transactionDate) === userId;
  const ownAccount = (account: typeof row.account) =>
    account?.userId === userId ? { id: account.id, name: account.name } : null;

  return {
    id: row.id,
    type: row.type,
    description: row.description,
    transactionDate: row.transactionDate,
    amount: row.amount,
    currency: row.currency,
    isOwner,
    paidBy: { id: row.paidBy.id, name: row.paidBy.name, isYou: isViewer(row.paidBy) },
    splits: row.splits
      .filter((split) => isOwner || isViewer(split.person))
      .map((split) => ({
        id: split.id,
        person: { id: split.person.id, name: split.person.name },
        isYou: isViewer(split.person),
        amount: split.amount,
        description: split.description,
        categories: split.categories
          .filter((category) => category.userId === userId)
          .map(({ id, name }) => ({ id, name })),
      })),
    card: row.card?.userId === userId ? { id: row.card.id, name: row.card.name, type: row.card.type } : null,
    account: ownAccount(row.account),
    toAccount: ownAccount(row.toAccount),
    vendor: isOwner ? row.vendor : null,
    notes: isOwner ? row.notes : null,
    merchantAmount: isOwner ? row.merchantAmount : null,
    merchantCurrency: isOwner ? row.merchantCurrency : null,
    toAmount: isOwner ? row.toAmount : null,
    recurringPayment: isOwner ? row.recurringPayment : null,
  };
}

/**
 * Builds the filter matching the transactions a user owns or has a split on.
 *
 * @param userId - The id of the viewing user.
 * @returns The transaction visibility filter.
 */
async function visibleTo(userId: string): Promise<Prisma.TransactionWhereInput> {
  return { OR: [{ userId }, { splits: { some: await getSplitFilterForUser(userId) } }] };
}

/**
 * Turns a month into a UTC date range, because transaction dates are plain dates.
 *
 * @param month - The month as `YYYY-MM`.
 * @returns A date filter from the first of the month up to, not including, the next.
 */
function monthRange(month: string) {
  const start = new Date(`${month}-01`);
  const end = new Date(start);
  end.setUTCMonth(end.getUTCMonth() + 1);
  return { gte: start, lt: end };
}

/**
 * Lists the transactions a user can see: their own, and others' with a split resolving to them.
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
  const filters: Prisma.TransactionWhereInput[] = [await visibleTo(userId)];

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
      select,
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
  const row = await db.transaction.findFirst({ where: { id, ...(await visibleTo(userId)) }, select });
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
      AND: [
        await getSplitFilterForUser(userId),
        // To-one relations are not soft-delete filtered automatically.
        { transaction: { deletedAt: null, type: { in: ['EXPENSE', 'REFUND'] }, transactionDate: monthRange(month) } },
      ],
    },
    select: { amount: true, transaction: { select: { type: true, currency: true } } },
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
