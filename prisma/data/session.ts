import 'server-only';

import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { cache } from 'react';

import { auth } from '@/lib/auth';
import { db } from '@/lib/db';

/**
 * Returns the session and user for the current request, cached per request.
 *
 * @returns The current session and its user, or null when there is no session.
 */
export const getCurrentSession = cache(async () =>
  auth.api.getSession({ headers: await headers() }),
);

/**
 * Returns the signed-in user for the current request.
 *
 * @returns The signed-in user, or null when there is no session.
 */
export const getCurrentUser = cache(
  async () => (await getCurrentSession())?.user ?? null,
);

/**
 * Returns the signed-in user, or redirects to /sign-in when there is none.
 *
 * @returns The signed-in user.
 */
export async function requireUser() {
  return (await requireSession()).user;
}

/**
 * Returns the current session and user, or redirects to /sign-in when there is
 * none.
 *
 * @returns The current session and its user.
 */
export async function requireSession() {
  const current = await getCurrentSession();
  if (!current) redirect('/sign-in');
  return current;
}

/**
 * Lists the signed-in user's unexpired sessions, most recently active first.
 *
 * @returns One entry per session, with `isCurrent` marking this request's own.
 */
export async function listMySessions() {
  const current = await requireSession();

  return (
    await db.session.findMany({
      where: { userId: current.user.id, expiresAt: { gt: new Date() } },
      select: {
        id: true,
        userAgent: true,
        ipAddress: true,
        createdAt: true,
        updatedAt: true,
      },
      orderBy: { updatedAt: 'desc' },
    })
  ).map((session) => ({
    ...session,
    isCurrent: session.id === current.session.id,
  }));
}
