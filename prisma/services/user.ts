'use server';

import { revalidatePath } from 'next/cache';
import { headers } from 'next/headers';

import { APIError } from 'better-auth/api';
import { z } from 'zod';

import { requireSession } from '@/prisma/data/session';
import type { User } from '@/prisma/generated/client';

import type { ErrorType } from '@/lib/action';
import { auth } from '@/lib/auth';
import { db, dbAs } from '@/lib/db';
import { profileSchema } from '@/lib/validations';

/**
 * Changes the signed-in user's display name and their self-Person's name.
 *
 * @param name - The new display name.
 * @returns An error, or the updated user.
 */
export async function updateName(name: string): Promise<ErrorType | User> {
  const current = await requireSession();

  const result = profileSchema.shape.name.safeParse(name);
  if (!result.success) return { error: result.error.issues[0].message };

  const actingDb = dbAs(current.user.id);
  const [user] = await actingDb.$transaction([
    actingDb.user.update({ where: { id: current.user.id }, data: { name: result.data, updatedById: current.user.id } }),
    actingDb.person.updateMany({
      where: { userId: current.user.id, linkedUserId: current.user.id, deletedAt: null },
      data: { name: result.data, updatedById: current.user.id },
    }),
  ]);
  revalidatePath('/', 'layout');
  return user;
}

/**
 * Changes the signed-in user's email, applied immediately.
 *
 * @param email - The new email address.
 * @returns An error, or the updated user.
 */
export async function updateEmail(email: string): Promise<ErrorType | User> {
  const current = await requireSession();

  const result = profileSchema.shape.email.safeParse(email);
  if (!result.success) return { error: result.error.issues[0].message };
  if (result.data === current.user.email) return db.user.findUniqueOrThrow({ where: { id: current.user.id } });

  const taken = await db.user.findUnique({ where: { email: result.data }, select: { id: true } });
  if (taken) return { error: 'That email is already in use.' };

  try {
    await auth.api.changeEmail({ body: { newEmail: result.data }, headers: await headers() });
  } catch (error) {
    if (error instanceof APIError && error.body?.code?.includes('ALREADY_EXISTS'))
      return { error: 'That email is already in use.' };
    throw error;
  }

  revalidatePath('/', 'layout');
  return db.user.findUniqueOrThrow({ where: { id: current.user.id } });
}

/**
 * Signs the caller out of one of their other devices.
 *
 * @param sessionId - The id of the session to end.
 * @returns An error, or nothing on success.
 */
export async function revokeSession(sessionId: string): Promise<ErrorType | void> {
  const current = await requireSession();

  if (!z.uuid().safeParse(sessionId).success) return { error: 'That device could not be found.' };
  if (sessionId === current.session.id) return { error: 'Use Sign out to end this session.' };

  await db.session.deleteMany({ where: { id: sessionId, userId: current.user.id } });
  revalidatePath('/profile');
}

/**
 * Signs the caller out of every device except the current one.
 *
 * @returns How many other sessions were ended, or an error.
 */
export async function revokeOtherSessions(): Promise<{ count: number } | ErrorType> {
  const current = await requireSession();

  const { count } = await db.session.deleteMany({
    where: { userId: current.user.id, id: { not: current.session.id }, expiresAt: { gt: new Date() } },
  });
  revalidatePath('/profile');
  return { count };
}
