import { renderToStaticMarkup } from 'react-dom/server';

import VendorsPage from '@/app/(app)/vendors/page';
import { expect, it, vi } from 'vitest';

const listVendors = vi.hoisted(() => vi.fn());
vi.mock('@/prisma/data/session', () => ({ requireUser: async () => ({ id: 'u1' }) }));
vi.mock('@/prisma/data/vendor', () => ({ listVendors }));
vi.mock('@/prisma/services/vendor', () => ({ createVendor: vi.fn(), updateVendor: vi.fn(), deleteVendor: vi.fn() }));

const render = async (vendors: unknown[]) => {
  listVendors.mockResolvedValue(vendors);
  return renderToStaticMarkup(await VendorsPage());
};

const vendor = { id: 'v1', name: 'amazon', matchPatterns: ['AMZN MKTP'], spent: [], transactionCount: 0 };

it('shows the count and every currency spent, singular and plural', async () => {
  const html = await render([
    {
      ...vendor,
      spent: [
        { currency: 'EUR', amount: 2000 },
        { currency: 'USD', amount: 64200 },
      ],
      transactionCount: 12,
    },
    { ...vendor, id: 'v2', spent: [{ currency: 'USD', amount: 2000 }], transactionCount: 1 },
  ]);

  expect(listVendors).toHaveBeenCalledWith('u1');
  const text = html.replace(/<[^>]*>/g, '');
  expect(text).toContain('12 transactions · €20.00 and $642.00 this year');
  expect(text).toContain('1 transaction · $20.00 this year');
  expect(html).toContain('AMZN MKTP');
});

it('says when a vendor has no spending and no patterns', async () => {
  const html = await render([{ ...vendor, matchPatterns: [] }]);

  expect(html).toContain('No spending this year');
  expect(html).toContain('No patterns yet');
});

it('shows the empty state without the footnote', async () => {
  const html = await render([]);

  expect(html).toContain('No vendors yet');
  expect(html).not.toContain('Patterns ignore upper and lower case');
});
