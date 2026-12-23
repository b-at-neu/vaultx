import 'server-only';

import { PrismaPg } from '@prisma/adapter-pg';

import { softDeleteAuditExtension } from '@/prisma/extensions/soft-delete-audit';
import { PrismaClient } from '@/prisma/generated/client';

const globalForDb = globalThis as unknown as { rawDb?: PrismaClient };

function createClient() {
  const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL });
  return new PrismaClient({ adapter });
}

// Better Auth and deliberate unfiltered access only.
export const rawDb = globalForDb.rawDb ?? createClient();

if (process.env.NODE_ENV !== 'production') globalForDb.rawDb = rawDb;

/** Read-only client: hides soft-deleted rows, and audited writes throw. */
export const db = rawDb.$extends(softDeleteAuditExtension(null));

export type AppDb = typeof db;

/**
 * Returns a write-capable client that soft-deletes on delete and stamps the audit columns with the actor.
 *
 * @param actorId - The id of the acting user.
 * @returns A client whose audited writes are attributed to the actor.
 */
export function dbAs(actorId: string) {
  return rawDb.$extends(softDeleteAuditExtension(actorId));
}
