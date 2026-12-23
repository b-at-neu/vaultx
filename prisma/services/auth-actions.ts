'use server';

import { headers } from 'next/headers';
import { redirect } from 'next/navigation';

import { APIError } from 'better-auth/api';

import type { ErrorType } from '@/lib/action';
import { isErrorType, parseInput } from '@/lib/action';
import { auth } from '@/lib/auth';
import { loginSchema, signUpSchema } from '@/lib/validations';

/**
 * Logs in a user with email and password, then redirects to /.
 *
 * @param input - Untrusted login payload `{ email, password }`.
 * @returns An `ErrorType` for expected failures, or redirects on success.
 */
export async function login(input: unknown): Promise<ErrorType | never> {
  const parsed = parseInput(loginSchema, input);
  if (isErrorType(parsed)) return parsed;

  try {
    await auth.api.signInEmail({ body: { email: parsed.email, password: parsed.password }, headers: await headers() });
  } catch (error) {
    if (error instanceof APIError && error.status === 401)
      return { error: 'Incorrect email or password.' };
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
export async function signUp(input: unknown): Promise<ErrorType | never> {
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
 * Signs the current user out and redirects to /login.
 * @returns `{ error }` if the auth API call fails.
 */
export async function signOut(): Promise<{ error: string }> {
  try {
    await auth.api.signOut({ headers: await headers() });
  } catch {
    return { error: 'Could not sign out. Try again.' };
  }
  redirect('/login');
}
