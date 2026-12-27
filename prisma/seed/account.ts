import type { SeedUser } from '@/prisma/seed/user';

/**
 * Creates the demo user's accounts.
 *
 * @param demo - The seeded demo user.
 * @returns The account ids.
 */
export async function seedAccounts(demo: SeedUser) {
  const owned = { userId: demo.id, ...demo.audit };
  const account = async (name: string, currency: string) =>
    (await demo.db.account.create({ data: { ...owned, name, currency } })).id;

  const checkingId = await account('Checking', 'USD');
  const savingsId = await account('Savings', 'USD');
  const euroId = await account('Euro Account', 'EUR');

  return { checkingId, savingsId, euroId };
}
