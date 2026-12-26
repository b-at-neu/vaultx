import 'server-only';

import { db } from '@/lib/db';

/**
 * Lists all non-deleted cards owned by a user, ordered by name.
 *
 * @param userId - The id of the owning user.
 * @returns An array of cards with `id`, `name`, `type`, `currency`, linked `account` (null if none or deleted) and `lastActivity`.
 */
export async function listCards(userId: string) {
  return (
    await db.card.findMany({
      where: { userId },
      select: {
        id: true,
        name: true,
        type: true,
        currency: true,
        account: { select: { id: true, name: true, deletedAt: true } },
        transactions: {
          where: { userId },
          orderBy: { transactionDate: 'desc' },
          take: 1,
          select: { transactionDate: true },
        },
      },
      orderBy: { name: 'asc' },
    })
  ).map(({ account, transactions, ...card }) => ({
    ...card,
    account: account && !account.deletedAt ? { id: account.id, name: account.name } : null,
    lastActivity: transactions.at(0)?.transactionDate ?? null,
  }));
}
