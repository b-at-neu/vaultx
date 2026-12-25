import { beforeEach, expect, it, vi } from 'vitest';

import { createCategory, deleteCategory, updateCategory } from '@/prisma/services/category';

const m = vi.hoisted(() => ({
  user: { id: 'u1' },
  category: { findFirst: vi.fn(), create: vi.fn(), update: vi.fn(), deleteMany: vi.fn() },
  revalidatePath: vi.fn(),
}));
vi.mock('@/prisma/data/session', () => ({
  requireUserDb: vi.fn(async () => ({ user: m.user, db: { category: m.category } })),
}));
vi.mock('next/cache', () => ({ revalidatePath: m.revalidatePath }));

beforeEach(() => vi.clearAllMocks());
it('createCategory returns a clash error when a duplicate name exists', async () => {
  m.category.findFirst.mockResolvedValue({ id: 'cat-existing' });
  expect(await createCategory({ name: 'Dining' })).toEqual({ error: 'You already have a category with that name.' });
});

it('updateCategory returns not-found when the category is not owned by the user', async () => {
  m.category.findFirst.mockResolvedValue(null);
  expect(await updateCategory('cat-1', { name: 'Dining' })).toEqual({ error: 'That category could not be found.' });
});

it('deleteCategory returns not-found when no rows are deleted', async () => {
  m.category.deleteMany.mockResolvedValue({ count: 0 });
  expect(await deleteCategory('cat-1')).toEqual({ error: 'That category could not be found.' });
});
