import { expect, it, vi } from 'vitest';

import { listAccounts } from '@/prisma/data/account';

const db = vi.hoisted(() => ({ account: { findMany: vi.fn() } }));
vi.mock('server-only', () => ({}));
vi.mock('@/lib/db', () => ({ db }));

it('takes the newest of own and incoming transactions, or null', async () => {
  const older = { transactionDate: new Date('2026-01-01') };
  const newer = { transactionDate: new Date('2026-02-01') };
  db.account.findMany.mockResolvedValue([
    { id: 'a1', transactions: [older], incomingTransfers: [newer] },
    { id: 'a2', transactions: [], incomingTransfers: [] },
  ]);

  expect(await listAccounts('u1')).toEqual([
    { id: 'a1', lastActivity: newer.transactionDate },
    { id: 'a2', lastActivity: null },
  ]);
});
