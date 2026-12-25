import { expect, it, vi } from 'vitest';

import { getSplitFilterForUser, resolvePerson } from '@/prisma/data/person';

const db = vi.hoisted(() => ({ person: { findMany: vi.fn() } }));
vi.mock('server-only', () => ({}));
vi.mock('@/lib/db', () => ({ db }));

const unlinkedAt = new Date('2026-03-10');

it.each([
  ['linked', 'u2', null, '2026-03-10', 'u2'],
  ['never linked', null, null, '2026-03-10', 'p1'],
  ['the day before unlinking', 'u2', unlinkedAt, '2026-03-09', 'u2'],
  ['the day of unlinking', 'u2', unlinkedAt, '2026-03-10', 'p1'],
])('resolves a Person that is %s', (_, linkedUserId, unlinked, date, expected) => {
  expect(resolvePerson({ id: 'p1', linkedUserId, unlinkedAt: unlinked }, new Date(date))).toBe(expected);
});

it('date-limits unlinked Persons and includes deleted ones', async () => {
  db.person.findMany.mockResolvedValue([
    { id: 'p1', unlinkedAt: null },
    { id: 'p2', unlinkedAt },
  ]);

  expect(await getSplitFilterForUser('u1')).toEqual({
    OR: [{ personId: { in: ['p1'] } }, { personId: 'p2', transaction: { transactionDate: { lt: unlinkedAt } } }],
  });
  expect(db.person.findMany).toHaveBeenCalledWith(
    expect.objectContaining({ where: { linkedUserId: 'u1', deletedAt: undefined } }),
  );
});
