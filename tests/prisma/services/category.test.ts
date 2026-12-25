import { beforeEach, describe, expect, it, vi } from 'vitest';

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

describe('createCategory', () => {
  beforeEach(() => vi.clearAllMocks());

  it('returns a schema error for a blank name without writing', async () => {
    const result = await createCategory({ name: '', description: null });
    expect(result).toEqual({ error: 'Enter a category name.' });
    expect(m.category.findFirst).not.toHaveBeenCalled();
    expect(m.category.create).not.toHaveBeenCalled();
  });

  it('returns a clash error when a duplicate name exists without creating', async () => {
    m.category.findFirst.mockResolvedValue({ id: 'cat-existing' });
    const result = await createCategory({ name: 'Groceries' });
    expect(result).toEqual({ error: 'You already have a category with that name.' });
    expect(m.category.create).not.toHaveBeenCalled();
  });

  it('creates category with userId, createdById, updatedById all set to the acting user', async () => {
    m.category.findFirst.mockResolvedValue(null);
    m.category.create.mockResolvedValue({ id: 'cat-1', name: 'Groceries', description: null });
    const result = await createCategory({ name: 'Groceries' });
    expect(result).toEqual({ id: 'cat-1', name: 'Groceries', description: null });
    expect(m.category.create).toHaveBeenCalledWith({
      data: { userId: 'u1', name: 'Groceries', description: null, createdById: 'u1', updatedById: 'u1' },
      select: { id: true, name: true, description: true },
    });
  });

  it('calls revalidatePath on success', async () => {
    m.category.findFirst.mockResolvedValue(null);
    m.category.create.mockResolvedValue({ id: 'cat-1', name: 'Groceries', description: null });
    await createCategory({ name: 'Groceries' });
    expect(m.revalidatePath).toHaveBeenCalledWith('/', 'layout');
  });
});

describe('updateCategory', () => {
  beforeEach(() => vi.clearAllMocks());

  it('returns not-found when the ownership read misses', async () => {
    m.category.findFirst.mockResolvedValue(null);
    const result = await updateCategory('cat-1', { name: 'Dining' });
    expect(result).toEqual({ error: 'That category could not be found.' });
    expect(m.category.update).not.toHaveBeenCalled();
  });

  it('returns a clash error when a duplicate name exists for another category', async () => {
    m.category.findFirst
      .mockResolvedValueOnce({ id: 'cat-1' }) // ownership check passes
      .mockResolvedValueOnce({ id: 'cat-2' }); // clash check finds duplicate
    const result = await updateCategory('cat-1', { name: 'Dining' });
    expect(result).toEqual({ error: 'You already have a category with that name.' });
    expect(m.category.update).not.toHaveBeenCalled();
  });

  it('updates the category and returns the updated row', async () => {
    m.category.findFirst
      .mockResolvedValueOnce({ id: 'cat-1' }) // ownership check passes
      .mockResolvedValueOnce(null); // no clash
    m.category.update.mockResolvedValue({ id: 'cat-1', name: 'Dining', description: null });
    const result = await updateCategory('cat-1', { name: 'Dining' });
    expect(result).toEqual({ id: 'cat-1', name: 'Dining', description: null });
    expect(m.category.update).toHaveBeenCalledWith({
      where: { id: 'cat-1' },
      data: { name: 'Dining', description: null, updatedById: 'u1' },
      select: { id: true, name: true, description: true },
    });
  });
});

describe('deleteCategory', () => {
  beforeEach(() => vi.clearAllMocks());

  it('returns not-found when count is 0', async () => {
    m.category.deleteMany.mockResolvedValue({ count: 0 });
    const result = await deleteCategory('cat-1');
    expect(result).toEqual({ error: 'That category could not be found.' });
    expect(m.category.deleteMany).toHaveBeenCalledWith({ where: { id: 'cat-1', userId: 'u1' } });
  });

  it('calls deleteMany with { id, userId } and revalidates on success', async () => {
    m.category.deleteMany.mockResolvedValue({ count: 1 });
    const result = await deleteCategory('cat-1');
    expect(result).toBeUndefined();
    expect(m.category.deleteMany).toHaveBeenCalledWith({ where: { id: 'cat-1', userId: 'u1' } });
    expect(m.revalidatePath).toHaveBeenCalledWith('/', 'layout');
  });
});
