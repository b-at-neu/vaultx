import type { SeedDates } from '@/prisma/seed/dates';
import type { SeedUser } from '@/prisma/seed/user';

/**
 * Creates the demo user's monthly repeating payments.
 *
 * @param demo - The seeded demo user.
 * @param dates - The date helpers of this seeding run.
 * @returns The repeating payment ids.
 */
export async function seedRecurringPayments(demo: SeedUser, { today, dayOfMonth }: SeedDates) {
  const owned = { userId: demo.id, ...demo.audit };
  const schedule = async (day: number) =>
    (
      await demo.db.recurringPayment.create({
        data: {
          ...owned,
          interval: 1,
          unit: 'MONTH',
          startDate: dayOfMonth(2, day),
          nextDueDate: dayOfMonth(dayOfMonth(0, day) > today ? 0 : -1, day),
        },
      })
    ).id;

  const rentId = await schedule(1);
  const subscriptionId = await schedule(15);

  return { rentId, subscriptionId };
}
