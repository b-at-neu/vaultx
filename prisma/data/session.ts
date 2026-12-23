import 'server-only';

import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { cache } from 'react';

import { auth } from '@/lib/auth';
import { db, dbAs } from '@/lib/db';

/**
 * Returns the session and user for the current request, cached per request.
 *
 * @returns The current session and its user, or null when there is no session.
 */
export const getCurrentSession = cache(async () => auth.api.getSession({ headers: await headers() }));

/**
 * Returns the signed-in user for the current request.
 *
 * @returns The signed-in user, or null when there is no session.
 */
export const getCurrentUser = cache(async () => (await getCurrentSession())?.user ?? null);

/**
 * Returns the signed-in user, or redirects to /login when there is none.
 *
 * @returns The signed-in user.
 */
export async function requireUser() {
  return (await requireSession()).user;
}

/**
 * Returns the signed-in user with a client whose writes are attributed to them,
 * or redirects to /login when there is none. The entry point for server
 * actions.
 *
 * @returns The signed-in user and a database client acting as that user.
 */
export async function requireUserDb() {
  const user = await requireUser();
  return { user, db: dbAs(user.id) };
}

/**
 * Returns the current session and user, or redirects to /login when there is
 * none.
 *
 * @returns The current session and its user.
 */
export async function requireSession() {
  const current = await getCurrentSession();
  if (!current) redirect('/login');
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
      select: { id: true, userAgent: true, ipAddress: true, createdAt: true, updatedAt: true },
      orderBy: { updatedAt: 'desc' },
    })
  ).map((session) => ({ ...session, isCurrent: session.id === current.session.id }));
}
