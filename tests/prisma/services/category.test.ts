import { beforeEach, expect, it, vi } from 'vitest';

import { createCategory, deleteCategory, updateCategory } from '@/prisma/services/category';

const id = '01970000-0000-7000-8000-000000000001';
const input = { name: 'Dining', description: null };
const m = vi.hoisted(() => ({
  user: { id: 'u1' },
  category: { findFirst: vi.fn(), create: vi.fn(), update: vi.fn(), delete: vi.fn() },
  revalidatePath: vi.fn(),
}));
vi.mock('@/prisma/data/session', () => ({
  requireUserDb: vi.fn(async () => ({ user: m.user, db: { category: m.category } })),
}));
vi.mock('next/cache', () => ({ revalidatePath: m.revalidatePath }));

beforeEach(() => vi.clearAllMocks());
it('createCategory returns a clash error when a duplicate name exists', async () => {
  m.category.findFirst.mockResolvedValue({ id: 'cat-existing' });
  expect(await createCategory(input)).toEqual({ error: 'You already have a category with that name.' });
});

it('update and delete refuse an invalid id and a record of someone else', async () => {
  m.category.findFirst.mockResolvedValue(null);
  for (const target of ['not-a-uuid', id]) {
    expect(await updateCategory(target, input)).toEqual({ error: 'That category could not be found.' });
    expect(await deleteCategory(target)).toEqual({ error: 'That category could not be found.' });
  }
  expect(m.category.findFirst).toHaveBeenCalledWith(expect.objectContaining({ where: { id, userId: 'u1' } }));
  expect(m.category.update).not.toHaveBeenCalled();
  expect(m.category.delete).not.toHaveBeenCalled();
});
