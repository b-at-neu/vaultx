import 'server-only';

import { db } from '@/lib/db';
import { totalByCurrency } from '@/lib/money';
import { monthRange } from '@/lib/utils';

/**
 * Lists a user's categories by name, each with this month's totals from the user's own splits and its budgets.
 *
 * @param userId - The id of the user.
 * @returns The categories with `spent` and `income` per currency in minor units, `splitCount` and `budgets`.
 */
export async function listCategories(userId: string) {
  const month = new Date().toISOString().slice(0, 7);

  return (
    await db.category.findMany({
      where: { userId },
      select: {
        id: true,
        name: true,
        description: true,
        budgets: {
          where: { userId },
          select: { id: true, name: true, amount: true, currency: true, period: true },
          orderBy: { name: 'asc' },
        },
        splits: {
          where: {
            person: { linkedUserId: userId, unlinkedAt: null },
            // To-one relations are not soft-delete filtered automatically.
            transaction: {
              deletedAt: null,
              type: { in: ['EXPENSE', 'REFUND', 'INCOME'] },
              transactionDate: monthRange(month),
            },
          },
          select: { amount: true, transaction: { select: { type: true, currency: true } } },
        },
      },
      orderBy: { name: 'asc' },
    })
  ).map(({ splits, ...category }) => {
    const amounts = splits.map(({ amount, transaction: { type, currency } }) => ({
      type,
      currency,
      amount: type === 'REFUND' ? -amount : amount,
    }));
    return {
      ...category,
      spent: totalByCurrency(amounts.filter(({ type }) => type !== 'INCOME')),
      income: totalByCurrency(amounts.filter(({ type }) => type === 'INCOME')),
      splitCount: splits.length,
    };
  });
}
