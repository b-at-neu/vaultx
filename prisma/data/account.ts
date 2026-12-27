import 'server-only';

import { db } from '@/lib/db';

/**
 * Lists all non-deleted accounts owned by a user, ordered by name.
 *
 * @param userId - The id of the owning user.
 * @returns An array of accounts with `id`, `name`, `currency` and `lastActivity` (newest transaction date or null).
 */
export async function listAccounts(userId: string) {
  const newest = {
    orderBy: { transactionDate: 'desc' },
    take: 1,
    select: { transactionDate: true },
  } as const;

  return (
    await db.account.findMany({
      where: { userId },
      select: {
        id: true,
        name: true,
        currency: true,
        transactions: { ...newest, where: { userId } },
        // Only the account's owner can choose it as the destination, whoever recorded the transaction.
        incomingTransfers: newest,
      },
      orderBy: { name: 'asc' },
    })
  ).map(({ transactions, incomingTransfers, ...account }) => ({
    ...account,
    lastActivity:
      [...transactions, ...incomingTransfers]
        .map((t) => t.transactionDate)
        .sort((a, b) => b.getTime() - a.getTime())
        .at(0) ?? null,
  }));
}
