import 'server-only';

import { toViewerTransaction } from '@/prisma/data/transaction';

import { db } from '@/lib/db';
import { totalByCurrency } from '@/lib/money';
import { getNextDueDate } from '@/lib/recurring-payments';
import { monthRange } from '@/lib/utils';

/**
 * Lists every user's active, unended schedules that are due today or earlier.
 *
 * @returns The due schedules.
 */
export async function listDueRecurringPayments() {
  const today = new Date(new Date().toISOString().slice(0, 10));
  const notEnded = [{ endDate: null }, { endDate: { gte: db.recurringPayment.fields.nextDueDate } }];
  return db.recurringPayment.findMany({ where: { active: true, nextDueDate: { lte: today }, OR: notEnded } });
}

/**
 * Lists a user's repeating payments and totals their part of this month's, recorded and still due.
 *
 * @param userId - The id of the user.
 * @returns The schedules (active, paused, then ended) and the monthly in and out totals per currency, in minor units.
 */
export async function getRecurringPayments(userId: string) {
  const month = monthRange(new Date().toISOString().slice(0, 7));

  const [recurringPayments, recordedSplits] = await Promise.all([
    db.recurringPayment.findMany({
      where: { userId },
      include: {
        transactions: {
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
          take: 1,
        },
      },
      orderBy: { nextDueDate: 'asc' },
    }),
    db.transactionSplit.findMany({
      where: {
        person: { linkedUserId: userId, unlinkedAt: null },
        // To-one relations are not soft-delete filtered automatically.
        transaction: { userId, deletedAt: null, transactionDate: month, recurringPayment: { deletedAt: null } },
      },
      include: { transaction: true },
    }),
  ]);

  const schedules = recurringPayments.map(({ transactions: [newest], ...schedule }) => ({
    ...schedule,
    status:
      schedule.endDate && schedule.endDate < schedule.nextDueDate
        ? ('ended' as const)
        : schedule.active
          ? ('active' as const)
          : ('paused' as const),
    transaction: newest ? toViewerTransaction(newest, userId) : null,
  }));
  const order = ['active', 'paused', 'ended'];
  schedules.sort((a, b) => order.indexOf(a.status) - order.indexOf(b.status));

  const amounts = recordedSplits.map(({ amount, transaction: { type, currency } }) => ({ type, currency, amount }));
  for (const schedule of schedules) {
    const { status, transaction, endDate } = schedule;
    if (status !== 'active' || !transaction) continue;

    const { type, currency } = transaction;
    const yours = transaction.splits.filter((split) => split.isYou);
    for (
      let date = schedule.nextDueDate;
      date < month.lt && (!endDate || date <= endDate);
      date = getNextDueDate(schedule, date)
    )
      if (date >= month.gte) amounts.push(...yours.map(({ amount }) => ({ type, currency, amount })));
  }

  return {
    schedules,
    monthly: {
      in: totalByCurrency(amounts.filter(({ type }) => type === 'INCOME')),
      out: totalByCurrency(
        amounts
          .filter(({ type }) => type === 'EXPENSE' || type === 'REFUND')
          .map(({ type, currency, amount }) => ({ currency, amount: type === 'REFUND' ? -amount : amount })),
      ),
    },
  };
}
