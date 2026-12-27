import type { User } from '@/prisma/generated/client';
import type { SeedUser } from '@/prisma/seed/user';

/**
 * Creates the demo user's people, and links the demo user and the friend both ways.
 *
 * @param demo - The seeded demo user.
 * @param friend - The seeded friend.
 * @param demoDetails - The name and email of the demo user.
 * @param friendDetails - The name and email of the friend.
 * @returns The ids of the people; `alexId` is the demo user as the friend's person.
 */
export async function seedPeople(
  demo: SeedUser,
  friend: SeedUser,
  demoDetails: Pick<User, 'name' | 'email'>,
  friendDetails: Pick<User, 'name' | 'email'>,
) {
  const { db } = demo;
  const owned = { userId: demo.id, ...demo.audit };

  const sam = await db.person.create({ data: { ...owned, ...friendDetails, linkedUserId: friend.id } });
  const jordan = await db.person.create({ data: { ...owned, name: 'Jordan Lee', email: 'jordan@vaultx.test' } });
  const priya = await db.person.create({ data: { ...owned, name: 'Priya Shah' } });
  const alex = await friend.db.person.create({
    data: { userId: friend.id, ...friend.audit, ...demoDetails, linkedUserId: demo.id },
  });

  return { samId: sam.id, jordanId: jordan.id, priyaId: priya.id, alexId: alex.id };
}
