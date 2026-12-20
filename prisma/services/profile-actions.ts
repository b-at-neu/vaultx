'use server';

import { revalidatePath } from 'next/cache';
import { headers } from 'next/headers';

import { APIError } from 'better-auth/api';
import { z } from 'zod';

import { requireSession } from '@/prisma/data/session';

import { auth } from '@/lib/auth';
import { db } from '@/lib/db';
import type { ErrorType } from '@/lib/toast';
import { profileSchema } from '@/lib/validations';

/**
 * Changes the signed-in user's display name (and their self-Person's name).
 *
 * @param name - The new display name.
 * @returns An error, or nothing on success.
 */
export async function updateName(name: string): Promise<ErrorType | void> {
  const current = await requireSession();

  const result = profileSchema.shape.name.safeParse(name);
  if (!result.success) return { error: result.error.issues[0].message };
  if (result.data === current.user.name) return;

  // renamed together so "me" in splits keeps the user's name
  await db.$transaction([
    db.user.update({
      where: { id: current.user.id },
      data: { name: result.data, updatedById: current.user.id },
    }),
    db.person.updateMany({
      where: {
        userId: current.user.id,
        linkedUserId: current.user.id,
        deletedAt: null,
      },
      data: { name: result.data, updatedById: current.user.id },
    }),
  ]);
  revalidatePath('/', 'layout');
}

/**
 * Changes the signed-in user's email. Applies immediately, since emails are
 * unverified.
 *
 * @param email - The new email address.
 * @returns An error, or nothing on success.
 */
export async function updateEmail(email: string): Promise<ErrorType | void> {
  const current = await requireSession();

  const result = profileSchema.shape.email.safeParse(email);
  if (!result.success) return { error: result.error.issues[0].message };
  if (result.data === current.user.email) return;

  // changeEmail silently succeeds for an existing email, so check first
  const taken = await db.user.findUnique({
    where: { email: result.data },
    select: { id: true },
  });
  if (taken) return { error: 'That email is already in use.' };

  try {
    await auth.api.changeEmail({
      body: { newEmail: result.data },
      headers: await headers(),
    });
  } catch (error) {
    // a concurrent signup can claim the email after the check above
    if (
      error instanceof APIError &&
      error.body?.code?.includes('ALREADY_EXISTS')
    )
      return { error: 'That email is already in use.' };
    throw error;
  }

  revalidatePath('/', 'layout');
}

/**
 * Signs the caller out of one of their other devices. Idempotent: an unknown
 * or already-revoked id still succeeds and reveals nothing.
 *
 * @param sessionId - The id of the session to end.
 * @returns An error, or nothing on success.
 */
export async function revokeSession(
  sessionId: string,
): Promise<ErrorType | void> {
  const current = await requireSession();

  const parsed = z.string().min(1).safeParse(sessionId);
  if (!parsed.success) return { error: 'That device could not be found.' };
  if (parsed.data === current.session.id)
    return { error: 'Use Sign out to end this session.' };

  await db.session.deleteMany({
    where: { id: parsed.data, userId: current.user.id },
  });
  revalidatePath('/', 'layout');
}

/**
 * Signs the caller out of every device except the current one.
 *
 * @returns How many other sessions were ended, or an error.
 */
export async function revokeOtherSessions(): Promise<
  { count: number } | ErrorType
> {
  const current = await requireSession();

  const { count } = await db.session.deleteMany({
    where: {
      userId: current.user.id,
      id: { not: current.session.id },
      expiresAt: { gt: new Date() },
    },
  });
  revalidatePath('/', 'layout');
  return { count };
}
