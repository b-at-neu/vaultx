import type { SeedDates } from '@/prisma/seed/dates';
import type { SeedUser } from '@/prisma/seed/user';

import { getCycleStart } from '@/lib/budgets';

/**
 * Creates the demo user's budgets with the limits of the current and previous cycle.
 *
 * @param demo - The seeded demo user.
 * @param dates - The date helpers of this seeding run.
 * @returns Nothing.
 */
export async function seedBudgets(demo: SeedUser, { today }: SeedDates) {
  const owned = { userId: demo.id, ...demo.audit };

  for (const [name, category, period, amount] of [
    ['Groceries', 'Groceries', 'MONTH', 30_000],
    ['Dining', 'Dining', 'WEEK', 6_000],
    ['All spending', undefined, 'MONTH', 300_000],
  ] as const) {
    const current = getCycleStart(period, today);
    const previous = getCycleStart(period, new Date(current.getTime() - 1));
    await demo.db.budget.create({
      data: {
        ...owned,
        name,
        categoryId: category && demo.categories.get(category),
        period,
        currency: 'USD',
        amount,
        history: { create: [previous, current].map((cycleStart) => ({ cycleStart, amount, ...demo.audit })) },
      },
    });
  }
}
