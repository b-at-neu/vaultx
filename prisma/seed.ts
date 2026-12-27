import type { User } from '@/prisma/generated/client';
import { seedAccounts } from '@/prisma/seed/account';
import { seedBudgets } from '@/prisma/seed/budget';
import { seedCards } from '@/prisma/seed/card';
import { seedDates } from '@/prisma/seed/dates';
import { seedPeople } from '@/prisma/seed/person';
import { seedRecurringPayments } from '@/prisma/seed/recurring-payment';
import { seedTransactions } from '@/prisma/seed/transaction';
import { seedUser } from '@/prisma/seed/user';
import { seedVendors } from '@/prisma/seed/vendor';

export const DEMO_PASSWORD = 'vaultx-demo';

/**
 * Creates a demo user with data dated around today, and a linked friend.
 *
 * @param demo - The name and email of the demo user.
 * @param friend - The name and email of the friend.
 * @returns The demo user's id.
 */
export async function seedDemoData(demo: Pick<User, 'name' | 'email'>, friend: Pick<User, 'name' | 'email'>) {
  const dates = seedDates();
  const demoUser = await seedUser(demo, DEMO_PASSWORD);
  const friendUser = await seedUser(friend, DEMO_PASSWORD);

  const people = await seedPeople(demoUser, friendUser, demo, friend);
  const vendors = await seedVendors(demoUser);
  const accounts = await seedAccounts(demoUser);
  const cards = await seedCards(demoUser, accounts.checkingId);
  const recurringPayments = await seedRecurringPayments(demoUser, dates);
  await seedTransactions(demoUser, friendUser, dates, {
    ...people,
    ...vendors,
    ...accounts,
    ...cards,
    ...recurringPayments,
  });
  await seedBudgets(demoUser, dates);

  return demoUser.id;
}
