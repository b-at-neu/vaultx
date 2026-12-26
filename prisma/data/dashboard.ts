import 'server-only';

import { getBalances } from '@/prisma/data/balances';
import { listBudgets } from '@/prisma/data/budget';
import { listPeople } from '@/prisma/data/person';
import { getRecurringPayments } from '@/prisma/data/recurring-payment';
import { getSpending, listTransactions } from '@/prisma/data/transaction';

import { totalByCurrency } from '@/lib/money';

/**
 * Loads everything the Home page shows.
 *
 * @param userId - The id of the viewing user.
 * @param month - The month as `YYYY-MM`, which only spending and budgets follow.
 * @returns The balances, spending, budgets, debts, recent transactions and coming-up payments, in minor units.
 */
export async function getDashboard(userId: string, month: string) {
  const today = new Date().toISOString().slice(0, 10);

  const [balances, spent, people, budgets, recentTransactions, { schedules }] = await Promise.all([
    getBalances(userId),
    getSpending(userId, month),
    listPeople(userId),
    listBudgets(userId, today.startsWith(month) ? today : `${month}-01`),
    listTransactions(userId, { limit: 5 }),
    getRecurringPayments(userId),
  ]);

  const owed = people.flatMap((person) => person.balances);

  return {
    ...balances,
    spent,
    spendingBudget: budgets.find(({ period, category }) => period === 'MONTH' && !category) ?? null,
    budgets,
    owedToYou: totalByCurrency(owed.filter(({ amount }) => amount > 0)),
    youOwe: totalByCurrency(owed.filter(({ amount }) => amount < 0)).map(({ currency, amount }) => ({
      currency,
      amount: -amount,
    })),
    people: people.map(({ id, name, isLinked, balances }) => ({ id, name, isLinked, balances })),
    recentTransactions,
    comingUp: schedules.filter(({ status, transaction }) => status === 'active' && transaction).slice(0, 3),
  };
}
