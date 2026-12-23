import { dbAs } from '@/lib/db';

/**
 * Creates the user's self-Person (linked to the user, no email) after sign-up.
 * Idempotent: does nothing when the self-Person already exists.
 *
 * @param user - The newly created user.
 * @param user.id - The user's id, used as owner, link target and audit user.
 * @param user.name - The user's display name, used as the Person's name.
 * @returns Resolves once the self-Person exists.
 */
export async function bootstrapNewUser(user: { id: string; name: string }): Promise<void> {
  const db = dbAs(user.id);
  const existing = await db.person.findFirst({
    where: { userId: user.id, linkedUserId: user.id },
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
