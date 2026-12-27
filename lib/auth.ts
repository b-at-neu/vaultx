import 'server-only';

import { nextCookies } from 'better-auth/next-js';

import { type BetterAuthPlugin, betterAuth } from 'better-auth';
import { prismaAdapter } from 'better-auth/adapters/prisma';
import { APIError, createAuthEndpoint } from 'better-auth/api';
import { setSessionCookie } from 'better-auth/cookies';
import { z } from 'zod';

import { bootstrapNewUser } from '@/lib/bootstrap-user';
import { rawDb } from '@/lib/db';

// Signs in a user by id without a password. It has no path, so it is never reachable over HTTP.
const signInAsPlugin = {
  id: 'sign-in-as',
  endpoints: {
    signInAs: createAuthEndpoint.serverOnly({ method: 'POST', body: z.object({ userId: z.uuid() }) }, async (ctx) => {
      const user = await ctx.context.internalAdapter.findUserById(ctx.body.userId);
      if (!user) throw new APIError('NOT_FOUND', { message: 'User not found' });

      const session = await ctx.context.internalAdapter.createSession(user.id);
      await setSessionCookie(ctx, { session, user });
    }),
  },
} satisfies BetterAuthPlugin;

export const auth = betterAuth({
  database: prismaAdapter(rawDb, { provider: 'postgresql' }),
  secret: process.env.BETTER_AUTH_SECRET,
  baseURL: process.env.BETTER_AUTH_URL ?? (process.env.VERCEL_URL && `https://${process.env.VERCEL_URL}`),
  emailAndPassword: { enabled: true, requireEmailVerification: false, autoSignIn: true },
  user: { changeEmail: { enabled: true, updateEmailWithoutVerification: true } },
  account: { modelName: 'authAccount' },
  advanced: { database: { generateId: false } },
  databaseHooks: {
    user: {
      create: {
        after: async (user) => {
          await bootstrapNewUser(user);
        },
      },
    },
  },
  plugins: [signInAsPlugin, nextCookies()],
});

export type AuthSession = typeof auth.$Infer.Session;
