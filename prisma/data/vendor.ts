import 'server-only';

import { db } from '@/lib/db';
import { totalByCurrency } from '@/lib/money';

/**
 * Lists a user's vendors by name, each with this year's spending from the user's own splits.
 *
 * @param userId - The id of the user.
 * @returns The vendors with `id`, `name`, `matchPatterns`, `spent` per currency in minor units and `transactionCount`.
 */
export async function listVendors(userId: string) {
  const year = new Date().getUTCFullYear();
  const person = { linkedUserId: userId, unlinkedAt: null };

  return (
    await db.vendor.findMany({
      where: { userId },
      select: {
        id: true,
        name: true,
        matchPatterns: true,
        transactions: {
          where: {
            userId,
            type: { in: ['EXPENSE', 'REFUND'] },
            transactionDate: { gte: new Date(Date.UTC(year, 0)), lt: new Date(Date.UTC(year + 1, 0)) },
            splits: { some: { person } },
          },
          select: { type: true, currency: true, splits: { where: { person }, select: { amount: true } } },
        },
      },
      orderBy: { name: 'asc' },
    })
  ).map(({ transactions, ...vendor }) => ({
    ...vendor,
    spent: totalByCurrency(
      transactions.flatMap(({ type, currency, splits }) =>
        splits.map(({ amount }) => ({ currency, amount: type === 'REFUND' ? -amount : amount })),
      ),
    ),
    transactionCount: transactions.length,
  }));
}
