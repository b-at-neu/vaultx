import { db } from '@/lib/db';

/**
 * Creates the user's self-Person (linked to the user, no email) after sign-up.
 * Idempotent: does nothing when the self-Person already exists.
 *
 * @param user - The newly created user.
 * @param user.id - The user's id, used as owner, link target and audit user.
 * @param user.name - The user's display name, used as the Person's name.
 * @returns Resolves once the self-Person exists.
 */
export async function bootstrapNewUser(user: {
  id: string;
  name: string;
}): Promise<void> {
  const existing = await db.person.findFirst({
    where: { userId: user.id, linkedUserId: user.id, deletedAt: null },
    select: { id: true },
  });
  if (existing) return;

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
}

/**
 * Renames a user and their self-Person in one transaction, so "me" in splits
 * keeps the user's name.
 *
 * @param userId - The user to rename, also used as the audit user.
 * @param name - The new display name. Must already be validated.
 * @returns Resolves once both rows are updated.
 */
export async function updateUserName(
  userId: string,
  name: string,
): Promise<void> {
  await db.$transaction([
    db.user.update({
      where: { id: userId },
      data: { name, updatedById: userId },
    }),
    db.person.updateMany({
      where: { userId, linkedUserId: userId, deletedAt: null },
      data: { name, updatedById: userId },
    }),
  ]);
}
