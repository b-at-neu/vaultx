import { dbAs } from '@/lib/db';

const STARTER_CATEGORIES = [
  'Groceries',
  'Dining',
  'Transport',
  'Housing',
  'Utilities',
  'Entertainment',
  'Shopping',
  'Income',
];

/**
 * Seeds the user's self-Person and starter categories after sign-up.
 * Both seeds are idempotent and independent: each is skipped when it already exists.
 *
 * @param user - The newly created user.
 * @param user.id - The user's id, used as owner, link target and audit user.
 * @param user.name - The user's display name, used as the Person's name.
 * @returns Resolves once both seeds exist.
 */
export async function bootstrapNewUser(user: { id: string; name: string }): Promise<void> {
  const db = dbAs(user.id);

  const existingPerson = await db.person.findFirst({
    where: { userId: user.id, linkedUserId: user.id },
    select: { id: true },
  });
  if (!existingPerson)
    await db.person.create({
      data: {
        userId: user.id,
        linkedUserId: user.id,
        createdById: user.id,
        updatedById: user.id,
        name: user.name,
        email: null,
      },
    });

  const hasCategories = await db.category.findFirst({ where: { userId: user.id }, select: { id: true } });
  if (!hasCategories)
    await db.category.createMany({
      data: STARTER_CATEGORIES.map((name) => ({ userId: user.id, name, createdById: user.id, updatedById: user.id })),
    });
}
