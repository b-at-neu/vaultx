import 'server-only';

import { getBalances } from '@/prisma/data/balances';
import { listBudgets } from '@/prisma/data/budget';
import { listCards } from '@/prisma/data/card';
import { listPeople } from '@/prisma/data/person';
import { getRecurringPayments } from '@/prisma/data/recurring-payment';
import { getSpending, listTransactions } from '@/prisma/data/transaction';

import { totalByCurrency } from '@/lib/money';

/**
 * Loads everything the Home page shows.
 *
 * @param userId - The id of the viewing user.
 * @param month - The month as `YYYY-MM`, which only spending and budgets follow.
 * @param email - The viewing user's own email, for the link status of their people.
 * @returns The balances, spending, budgets, debts, recent transactions and coming-up payments, in minor units.
 */
export async function getDashboard(userId: string, month: string, email: string) {
  const today = new Date().toISOString().slice(0, 10);

  const [balances, cards, spent, people, budgets, recentTransactions, { schedules }] = await Promise.all([
    getBalances(userId),
    listCards(userId),
    getSpending(userId, month),
    listPeople(userId, email),
    listBudgets(userId, today.startsWith(month) ? today : `${month}-01`),
    listTransactions(userId, { limit: 6 }),
    getRecurringPayments(userId),
  ]);

  const owed = people.flatMap((person) => person.balances);

  return {
    ...balances,
    // Debit cards have no balance of their own.
    cards: cards.map((card) => ({ ...card, owed: balances.cards.find(({ id }) => id === card.id)?.owed ?? 0 })),
    spent,
    spendingBudget: budgets.find(({ period, category }) => period === 'MONTH' && !category) ?? null,
    budgets,
    owedToYou: totalByCurrency(owed.filter(({ amount }) => amount > 0)),
    youOwe: totalByCurrency(owed.filter(({ amount }) => amount < 0)).map(({ currency, amount }) => ({
      currency,
      amount: -amount,
    })),
    people: people.map(({ id, name, status, balances }) => ({ id, name, status, balances })),
    recentTransactions,
    comingUp: schedules.filter(({ status, transaction }) => status === 'active' && transaction).slice(0, 3),
  };
}
