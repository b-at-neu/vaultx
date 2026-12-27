import { renderToStaticMarkup } from 'react-dom/server';

import TransactionsPage from '@/app/(app)/transactions/page';
import { afterAll, beforeAll, beforeEach, expect, it, vi } from 'vitest';

const listTransactions = vi.hoisted(() => vi.fn());
vi.mock('next/navigation', () => ({ useRouter: () => ({}), usePathname: () => '/transactions' }));
vi.mock('@/prisma/data/session', () => ({ requireUser: async () => ({ id: 'u1' }) }));
vi.mock('@/prisma/data/account', () => ({ listAccounts: async () => [] }));
vi.mock('@/prisma/data/card', () => ({ listCards: async () => [] }));
vi.mock('@/prisma/data/transaction', () => ({
  listTransactions,
  getTransactionOptions: async () => ({ categories: [] }),
}));
vi.mock('@/prisma/services/transaction', () => ({}));
vi.mock('@/prisma/services/recurring-payment', () => ({}));

beforeAll(() => vi.useFakeTimers({ now: new Date('2026-12-20'), toFake: ['Date'] }));
afterAll(() => vi.useRealTimers());
beforeEach(() => listTransactions.mockReset().mockResolvedValue([]));

const render = async (params: Awaited<Parameters<typeof TransactionsPage>[0]['searchParams']> = {}) =>
  renderToStaticMarkup(await TransactionsPage({ searchParams: Promise.resolve(params) }));

it('opens on the current month and offers all time when it is empty', async () => {
  const html = await render();

  expect(listTransactions).toHaveBeenCalledWith('u1', expect.objectContaining({ month: '2026-12' }));
  expect(html).toContain('Nothing in December 2026');
  expect(html).toContain('Show all time');
});

it('passes no month for all time', async () => {
  const html = await render({ month: 'all' });

  expect(listTransactions).toHaveBeenCalledWith('u1', expect.objectContaining({ month: undefined }));
  expect(html).toContain('No transactions yet');
  expect(html).toMatch(/disabled=""[^>]*aria-label="Previous month"|aria-label="Previous month"[^>]*disabled=""/);
});

it.each([{ month: '2026-13' }, { q: ['a', 'b'] }, { type: 'nope' }, { account: ['a', 'b'] }])(
  'ignores the invalid filter %o',
  async (params) => {
    const html = await render(params);

    expect(listTransactions).toHaveBeenCalledWith('u1', { month: '2026-12' });
    expect(html).toContain('Nothing in December 2026');
  },
);

it('passes the filters to the query and offers to clear them, keeping the month', async () => {
  const html = await render({ q: 'cafe', type: 'shared', month: '2026-03', account: 'c1' });

  expect(listTransactions).toHaveBeenCalledWith('u1', {
    search: 'cafe',
    type: 'shared',
    month: '2026-03',
    cardOrAccountId: 'c1',
  });
  expect(html).toContain('No transactions match');
  expect(html).toContain('href="/transactions?month=2026-03"');
});
