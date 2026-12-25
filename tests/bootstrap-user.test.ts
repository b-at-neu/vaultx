import { beforeEach, describe, expect, it, vi } from 'vitest';

import { bootstrapNewUser } from '@/lib/bootstrap-user';

const { personFindFirst, personCreate, categoryFindFirst, categoryCreateMany } = vi.hoisted(() => ({
  personFindFirst: vi.fn(),
  personCreate: vi.fn(),
  categoryFindFirst: vi.fn(),
  categoryCreateMany: vi.fn(),
}));

vi.mock('@/lib/db', () => ({
  dbAs: () => ({
    person: { findFirst: personFindFirst, create: personCreate },
    category: { findFirst: categoryFindFirst, createMany: categoryCreateMany },
  }),
}));

describe('bootstrapNewUser', () => {
  beforeEach(() => {
    personFindFirst.mockReset();
    personCreate.mockReset().mockResolvedValue({});
    categoryFindFirst.mockReset();
    categoryCreateMany.mockReset().mockResolvedValue({ count: 8 });
  });

  it('creates the self-Person for a fresh user', async () => {
    personFindFirst.mockResolvedValue(null);
    categoryFindFirst.mockResolvedValue(null);

    await bootstrapNewUser({ id: 'user-1', name: 'Ada' });

    expect(personFindFirst).toHaveBeenCalledWith({
      where: { userId: 'user-1', linkedUserId: 'user-1' },
      select: { id: true },
    });
    expect(personCreate).toHaveBeenCalledTimes(1);
    expect(personCreate).toHaveBeenCalledWith({
      data: {
        userId: 'user-1',
        linkedUserId: 'user-1',
        createdById: 'user-1',
        updatedById: 'user-1',
        name: 'Ada',
        email: null,
      },
    });
  });

  it('does nothing for the self-Person when it already exists', async () => {
    personFindFirst.mockResolvedValue({ id: 'person-1' });
    categoryFindFirst.mockResolvedValue(null);

    await bootstrapNewUser({ id: 'user-1', name: 'Ada' });

    expect(personCreate).not.toHaveBeenCalled();
  });

  it('seeds 8 starter categories for a fresh user', async () => {
    personFindFirst.mockResolvedValue(null);
    categoryFindFirst.mockResolvedValue(null);

    await bootstrapNewUser({ id: 'user-1', name: 'Ada' });

    expect(categoryCreateMany).toHaveBeenCalledTimes(1);
    const { data } = categoryCreateMany.mock.calls[0][0] as {
      data: Array<{ userId: string; name: string; createdById: string; updatedById: string }>;
    };
    expect(data).toHaveLength(8);
    for (const row of data) {
      expect(row.userId).toBe('user-1');
      expect(row.createdById).toBe('user-1');
      expect(row.updatedById).toBe('user-1');
    }
  });

  it('skips category seeding when categories already exist', async () => {
    personFindFirst.mockResolvedValue(null);
    categoryFindFirst.mockResolvedValue({ id: 'cat-1' });

    await bootstrapNewUser({ id: 'user-1', name: 'Ada' });

    expect(categoryCreateMany).not.toHaveBeenCalled();
  });
});
