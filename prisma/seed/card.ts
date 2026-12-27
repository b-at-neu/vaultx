import type { SeedUser } from '@/prisma/seed/user';

/**
 * Creates the demo user's cards.
 *
 * @param demo - The seeded demo user.
 * @param checkingId - The account the debit card draws from.
 * @returns The card ids.
 */
export async function seedCards(demo: SeedUser, checkingId: string) {
  const owned = { userId: demo.id, ...demo.audit };

  const debit = await demo.db.card.create({
    data: { ...owned, type: 'DEBIT', name: 'Everyday Debit', currency: 'USD', accountId: checkingId },
  });
  const credit = await demo.db.card.create({
    data: { ...owned, type: 'CREDIT', name: 'Travel Visa', currency: 'USD' },
  });

  return { debitId: debit.id, creditId: credit.id };
}
