import { expect, it, vi } from 'vitest';

import { listCards } from '@/prisma/data/card';

const db = vi.hoisted(() => ({ card: { findMany: vi.fn() } }));
vi.mock('server-only', () => ({}));
vi.mock('@/lib/db', () => ({ db }));

it('returns a live linked account and hides a soft-deleted one', async () => {
  const account = { id: 'a1', name: 'Checking', deletedAt: null };
  db.card.findMany.mockResolvedValue([
    { id: 'c1', account, transactions: [] },
    { id: 'c2', account: { ...account, deletedAt: new Date() }, transactions: [] },
  ]);

  expect(await listCards('u1')).toEqual([
    { id: 'c1', account: { id: 'a1', name: 'Checking' }, lastActivity: null },
    { id: 'c2', account: null, lastActivity: null },
  ]);
});
