import type { User } from '@/prisma/generated/client';

import { auth } from '@/lib/auth';
import { dbAs, rawDb } from '@/lib/db';

/**
 * Signs up a seeded user and loads their own person and categories.
 *
 * @param user - The name and email of the user.
 * @param password - The password they can log in with.
 * @returns The user's id, write client, audit columns, own person id and category ids by name.
 */
export async function seedUser(user: Pick<User, 'name' | 'email'>, password: string) {
  const { id } = (await auth.api.signUpEmail({ body: { ...user, password } })).user;
  // Nobody uses the session sign-up opens, and its cookie must not outlive a failed seeding.
  await rawDb.session.deleteMany({ where: { userId: id } });

  const db = dbAs(id);
  const audit = { createdById: id, updatedById: id };
  const self = await db.person.findFirstOrThrow({ where: { userId: id, linkedUserId: id }, select: { id: true } });
  const categories = new Map(
    (await db.category.findMany({ where: { userId: id } })).map((category) => [category.name, category.id]),
  );
  return { id, db, audit, selfId: self.id, categories };
}

export type SeedUser = Awaited<ReturnType<typeof seedUser>>;
