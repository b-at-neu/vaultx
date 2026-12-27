'use server';

import { headers } from 'next/headers';
import { redirect } from 'next/navigation';

import { APIError } from 'better-auth/api';
import { z } from 'zod';

import { seedDemoData } from '@/prisma/seed';

import { type ErrorType, isErrorType, parseInput } from '@/lib/action';
import { auth } from '@/lib/auth';
import { isBypassLoginEnabled } from '@/lib/bypass-login';
import { db } from '@/lib/db';
import { type LoginInput, type SignUpInput, loginSchema, signUpSchema } from '@/lib/validations';

/**
 * Logs in a user with email and password, then redirects to /.
 *
 * @param input - Untrusted login payload `{ email, password }`.
 * @returns An `ErrorType` for expected failures, or redirects on success.
 */
export async function login(input: LoginInput): Promise<ErrorType | never> {
  const parsed = parseInput(loginSchema, input);
  if (isErrorType(parsed)) return parsed;

  try {
    await auth.api.signInEmail({ body: { email: parsed.email, password: parsed.password }, headers: await headers() });
  } catch (error) {
    if (error instanceof APIError && error.status === 401) return { error: 'Incorrect email or password.' };
    throw error;
  }

  redirect('/');
}

/**
 * Creates a new account and signs the user in, then redirects to /.
 *
 * @param input - Untrusted sign-up payload `{ name, email, password }`.
 * @returns An `ErrorType` for expected failures, or redirects on success.
 */
export async function signUp(input: SignUpInput): Promise<ErrorType | never> {
  const parsed = parseInput(signUpSchema, input);
  if (isErrorType(parsed)) return parsed;

  try {
    await auth.api.signUpEmail({
      body: { name: parsed.name, email: parsed.email, password: parsed.password },
      headers: await headers(),
    });
  } catch (error) {
    if (error instanceof APIError && error.body?.code?.includes('ALREADY_EXISTS'))
      return { error: 'An account with that email already exists.' };
    throw error;
  }

  redirect('/');
}

/**
 * Signs in as any user without a password, then redirects to /. Off on production.
 *
 * @param userId - The id of the user to sign in as.
 * @returns An `ErrorType` for expected failures, or redirects on success.
 */
export async function bypassLogin(userId: string): Promise<ErrorType | never> {
  if (!isBypassLoginEnabled()) return { error: 'Bypass login is turned off.' };

  if (!z.uuid().safeParse(userId).success || !(await db.user.findUnique({ where: { id: userId } })))
    return { error: 'That user could not be found.' };

  await auth.api.signInAs({ body: { userId }, headers: await headers() });

  redirect('/');
}

/**
 * Creates a user with demo data and a linked friend, then signs in as that user. Off on production.
 *
 * @returns An `ErrorType` for expected failures, or redirects on success.
 */
export async function createRandomUser(): Promise<ErrorType | never> {
  if (!isBypassLoginEnabled()) return { error: 'Bypass login is turned off.' };

  const suffix = crypto.randomUUID().slice(0, 8);
  const userId = await seedDemoData(
    { name: `Test User ${suffix}`, email: `user-${suffix}@vaultx.test` },
    { name: `Test Friend ${suffix}`, email: `friend-${suffix}@vaultx.test` },
  );

  return bypassLogin(userId);
}

/**
 * Signs the current user out and redirects to /login.
 * @returns Never; it always redirects.
 */
export async function signOut(): Promise<never> {
  await auth.api.signOut({ headers: await headers() });
  redirect('/login');
}
