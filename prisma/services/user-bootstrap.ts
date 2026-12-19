import type { Prisma } from '@/prisma/generated/client';

export async function bootstrapNewUser(
  tx: Prisma.TransactionClient,
  user: { id: string; name: string },
): Promise<void> {
  const existing = await tx.person.findFirst({
    where: { userId: user.id, linkedUserId: user.id, deletedAt: null },
    select: { id: true },
  });
  if (existing) return;

  await tx.person.create({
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
