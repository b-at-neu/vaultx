import { renderToStaticMarkup } from 'react-dom/server';

import CategoriesPage from '@/app/(app)/categories/page';
import { beforeEach, expect, it, vi } from 'vitest';

const listCategories = vi.hoisted(() => vi.fn());
vi.mock('@/prisma/data/session', () => ({ requireUser: async () => ({ id: 'u1' }) }));
vi.mock('@/prisma/data/category', () => ({ listCategories }));
vi.mock('@/prisma/services/category', () => ({
  createCategory: vi.fn(),
  updateCategory: vi.fn(),
  deleteCategory: vi.fn(),
}));

const category = { id: 'c1', name: 'Dining', description: null, budgets: [], spent: [], income: [], splitCount: 0 };

beforeEach(() => listCategories.mockReset());

const render = async (...categories: object[]) => {
  listCategories.mockResolvedValue(categories);
  return renderToStaticMarkup(await CategoriesPage()).replace(/<[^>]*>/g, '');
};

it('shows spending, income and each currency separately, with the split count after the last amount', async () => {
  const text = await render(
    {
      ...category,
      spent: [
        { currency: 'EUR', amount: 1200 },
        { currency: 'USD', amount: 46200 },
      ],
      income: [{ currency: 'USD', amount: 300000 }],
      splitCount: 2,
    },
    { ...category, id: 'c2', spent: [{ currency: 'USD', amount: 500 }], splitCount: 1 },
  );

  expect(listCategories).toHaveBeenCalledWith('u1');
  expect(text).toContain('€12.00$462.00+$3,000.00 · 2 splits');
  expect(text).toContain('$5.00 · 1 split');
});

it('shows a badge per budget, or says there is none', async () => {
  const text = await render({
    ...category,
    budgets: [
      { id: 'b1', amount: 50000, currency: 'USD', period: 'MONTH' },
      { id: 'b2', amount: 600000, currency: 'USD', period: 'YEAR' },
    ],
  });

  expect(text).toContain('$500.00 / month');
  expect(text).toContain('$6,000.00 / year');
  expect(text).not.toContain('No budget');
  expect(await render(category)).toContain('No budget');
});

it('shows zero spending when nothing was spent, with or without income', async () => {
  const empty = await render(category);

  expect(empty).toContain('$0.00');
  expect(empty).not.toContain('0 splits');
  expect(await render({ ...category, income: [{ currency: 'USD', amount: 300 }], splitCount: 1 })).toContain(
    '$0.00+$3.00 · 1 split',
  );
});

it('edits with a pencil and has no bin in the row', async () => {
  listCategories.mockResolvedValue([category]);
  const markup = renderToStaticMarkup(await CategoriesPage());

  expect(markup).toContain('aria-label="Edit Dining"');
  expect(markup).not.toContain('Delete Dining');
});

it('shows the empty state', async () => {
  const text = await render();

  expect(text).toContain('No categories yet');
  expect(text).toContain('Add category');
});
