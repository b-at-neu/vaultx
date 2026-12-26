import 'server-only';

import type { Budget, BudgetHistory } from '@/prisma/generated/client';

import { isErrorType } from '@/lib/action';
import { db } from '@/lib/db';
import { convertCurrency } from '@/lib/exchange-rates';

/**
 * Builds a budget's cycles with the user's spending and the limit of each.
 *
 * @param userId - The id of the user.
 * @param budget - The budget with its category and history.
 * @param from - A day in the first cycle.
 * @param to - A day in the last cycle.
 * @param upcoming - The minimum number of cycles after today to include.
 * @returns The cycles, oldest first.
 */
async function getCycles(
  userId: string,
  budget: Pick<Budget, 'period' | 'currency' | 'amount'> & {
    category: { id: string } | null;
    history: Pick<BudgetHistory, 'cycleStart' | 'amount'>[];
  },
  from: Date,
  to: Date,
  upcoming: number,
) {
  const today = new Date(new Date().toISOString().slice(0, 10));

  const first = new Date(from.toISOString().slice(0, 10));
  if (budget.period === 'WEEK') first.setUTCDate(first.getUTCDate() - ((first.getUTCDay() + 6) % 7));
  if (budget.period === 'MONTH') first.setUTCDate(1);
  if (budget.period === 'YEAR') first.setUTCMonth(0, 1);

  const [years, months, days] = { DAY: [0, 0, 1], WEEK: [0, 0, 7], MONTH: [0, 1, 0], YEAR: [1, 0, 0] }[budget.period];
  const ranges: { start: Date; end: Date }[] = [];
  let start = first;
  let ahead = 0;
  while (start <= to || ahead < upcoming) {
    const end = new Date(
      Date.UTC(start.getUTCFullYear() + years, start.getUTCMonth() + months, start.getUTCDate() + days),
    );
    if (start > today) ahead++;
    ranges.push({ start, end });
    start = end;
  }

  const splits = await db.transactionSplit.findMany({
    where: {
      person: { linkedUserId: userId, unlinkedAt: null },
      // To-one relations are not soft-delete filtered automatically.
      transaction: { deletedAt: null, type: { in: ['EXPENSE', 'REFUND'] }, transactionDate: { gte: first, lt: start } },
      ...(budget.category && { categories: { some: { id: budget.category.id } } }),
    },
    include: { transaction: true },
  });

  const amounts = await Promise.all(
    splits.map(async ({ amount, transaction }) => {
      const { type, currency, merchantCurrency, merchantAmount, transactionDate: date } = transaction;
      const sign = type === 'REFUND' ? -1 : 1;
      const original = { currency, amount: sign * amount };

      if (currency !== budget.currency && merchantCurrency === budget.currency && merchantAmount !== null)
        return { date, value: sign * Math.round((merchantAmount * amount) / transaction.amount) };

      const value = await convertCurrency(amount, currency, budget.currency, date.toISOString().slice(0, 10));
      if (isErrorType(value)) return { date, value: 0, unconverted: original };
      return { date, value: sign * value, converted: currency === budget.currency ? undefined : original };
    }),
  );

  const totalByCurrency = (originals: ({ currency: string; amount: number } | undefined)[]) => {
    const totals = new Map<string, number>();
    for (const original of originals)
      if (original) totals.set(original.currency, (totals.get(original.currency) ?? 0) + original.amount);
    return [...totals].map(([currency, amount]) => ({ currency, amount }));
  };

  return ranges.map(({ start, end }) => {
    const inCycle = amounts.filter(({ date }) => date >= start && date < end);
    const override = budget.history.findLast(({ cycleStart }) => cycleStart >= start && cycleStart < end);
    return {
      start,
      end,
      limit: override?.amount ?? budget.amount,
      status: end <= today ? 'frozen' : start <= today ? 'current' : override ? 'override' : 'default',
      spent: inCycle.reduce((sum, { value }) => sum + value, 0),
      converted: totalByCurrency(inCycle.map(({ converted }) => converted)),
      unconverted: totalByCurrency(inCycle.map(({ unconverted }) => unconverted)),
    };
  });
}

/**
 * Lists a user's budgets, each with the cycle containing a date.
 *
 * @param userId - The id of the user.
 * @param date - A day in the wanted cycle (YYYY-MM-DD), today by default.
 * @returns The budgets by name, each with its spent and limit for that cycle.
 */
export async function listBudgets(userId: string, date = new Date().toISOString().slice(0, 10)) {
  const budgets = await db.budget.findMany({
    where: { userId },
    select: {
      id: true,
      name: true,
      period: true,
      currency: true,
      amount: true,
      category: { select: { id: true, name: true } },
      history: { select: { cycleStart: true, amount: true }, orderBy: { createdAt: 'asc' } },
    },
    orderBy: { name: 'asc' },
  });
  const day = new Date(date);

  return Promise.all(
    budgets.map(async ({ history, ...budget }) => ({
      ...budget,
      cycle: (await getCycles(userId, { ...budget, history }, day, day, 0))[0],
    })),
  );
}

/**
 * Gets one of a user's budgets with all its cycles.
 *
 * @param userId - The id of the user.
 * @param id - The id of the budget.
 * @returns The budget with its cycles, oldest first, or null when it is missing, deleted or not the user's.
 */
export async function getBudgetHistory(userId: string, id: string) {
  const found = await db.budget.findFirst({
    where: { id, userId },
    select: {
      id: true,
      name: true,
      period: true,
      currency: true,
      amount: true,
      category: { select: { id: true, name: true } },
      history: { select: { cycleStart: true, amount: true }, orderBy: { createdAt: 'asc' } },
      createdAt: true,
    },
  });
  if (!found) return null;

  const { createdAt, history, ...budget } = found;
  const times = history.map(({ cycleStart }) => cycleStart.getTime());
  const from = new Date(Math.min(createdAt.getTime(), ...times));
  const to = new Date(Math.max(Date.now(), ...times));

  return { ...budget, cycles: await getCycles(userId, { ...budget, history }, from, to, 2) };
}
