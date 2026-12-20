import 'server-only';

import { nextCookies } from 'better-auth/next-js';

import { betterAuth } from 'better-auth';
import { prismaAdapter } from 'better-auth/adapters/prisma';

import { bootstrapNewUser } from '@/prisma/services/user';

import { db } from '@/lib/db';

export const auth = betterAuth({
  database: prismaAdapter(db, { provider: 'postgresql' }),
  secret: process.env.BETTER_AUTH_SECRET,
  baseURL:
    process.env.BETTER_AUTH_URL ??
    (process.env.VERCEL_URL && `https://${process.env.VERCEL_URL}`),
  emailAndPassword: {
    enabled: true,
    requireEmailVerification: false,
    autoSignIn: true,
  },
  user: {
    changeEmail: { enabled: true, updateEmailWithoutVerification: true },
  },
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
  plugins: [nextCookies()],
});

export type AuthSession = typeof auth.$Infer.Session;
