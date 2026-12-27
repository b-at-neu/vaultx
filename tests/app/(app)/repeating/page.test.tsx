import { renderToStaticMarkup } from 'react-dom/server';

import RepeatingPage from '@/app/(app)/repeating/page';
import { afterAll, beforeAll, expect, it, vi } from 'vitest';

const getRecurringPayments = vi.hoisted(() => vi.fn());
vi.mock('@/prisma/data/session', () => ({ requireUser: async () => ({ id: 'u1' }) }));
vi.mock('@/prisma/data/recurring-payment', () => ({ getRecurringPayments }));
vi.mock('@/prisma/services/recurring-payment', () => ({}));
vi.mock('@/prisma/data/transaction', () => ({ getTransactionOptions: vi.fn() }));
vi.mock('@/prisma/services/transaction', () => ({}));

beforeAll(() => vi.useFakeTimers({ now: new Date('2026-12-10'), toFake: ['Date'] }));
afterAll(() => vi.useRealTimers());

const schedule = (id: string, status: 'active' | 'paused' | 'ended', date: string, name: string | null) => ({
  id,
  status,
  interval: 1,
  unit: 'MONTH',
  startDate: new Date('2026-01-01'),
  nextDueDate: new Date(date),
  endDate: null,
  transaction: name && {
    type: 'EXPENSE',
    amount: 2299,
    currency: 'USD',
    description: name,
    vendor: null,
    paidBy: { name: 'Demo', isYou: true },
    splits: [],
    card: null,
    account: null,
  },
});

const render = async (schedules: ReturnType<typeof schedule>[], out: { currency: string; amount: number }[] = []) => {
  getRecurringPayments.mockResolvedValue({ schedules, monthly: { in: [], out } });
  return renderToStaticMarkup(await RepeatingPage());
};

it('totals each currency, with $0.00 when there is nothing', async () => {
  const html = await render(
    [schedule('1', 'active', '2026-12-20', 'Netflix')],
    [
      { currency: 'EUR', amount: 500 },
      { currency: 'USD', amount: 1000 },
    ],
  );

  expect(html).toContain('€5.00');
  expect(html).toContain('$10.00');
  expect(html).toContain('$0.00');
});

it('skips a schedule with no payment left for next up', async () => {
  const html = await render([
    schedule('1', 'active', '2026-12-15', null),
    schedule('2', 'active', '2026-12-20', 'Netflix'),
  ]);

  expect(html).toContain('Netflix · ');
  expect(html).toContain('Deleted payment');
  expect(html).toContain('No payment left to copy');
});

it('shows the badge, next date and buttons for each status', async () => {
  const [, active, paused, ended] = (
    await render([
      schedule('1', 'active', '2027-01-05', 'Rent'),
      schedule('2', 'paused', '2026-12-21', 'Gym'),
      schedule('3', 'ended', '2026-12-22', 'Phone'),
    ])
  )
    .split('<tr')
    .slice(1);

  expect(active).toContain('Active');
  expect(active).toContain('Jan 5, 2027');
  expect(active).toContain('aria-label="Pause Rent"');
  expect(paused).toContain('Paused');
  expect(paused).not.toContain('Dec 21');
  expect(paused).toContain('aria-label="Resume Gym"');
  expect(ended).toContain('Ended');
  expect(ended).not.toContain('Dec 22');
  expect(ended).not.toMatch(/aria-label="(Pause|Resume) Phone"/);
});

it('says nothing is scheduled when nothing is active', async () => {
  expect(await render([schedule('1', 'paused', '2026-12-20', 'Gym')])).toContain('Nothing scheduled');
});

it('has an enabled create button in the header, and another in the empty state', async () => {
  const buttons = (html: string) =>
    html.split('<button').filter((button) => button.split('</button>')[0].includes('New repeating payment'));

  const filled = buttons(await render([schedule('1', 'active', '2026-12-20', 'Netflix')]));
  const empty = buttons(await render([]));

  expect(filled).toHaveLength(1);
  expect(empty).toHaveLength(2);
  for (const button of [...filled, ...empty]) expect(button).not.toContain('disabled=""');
});

it('shows the empty state without cards or a table', async () => {
  const html = await render([]);

  expect(html).toContain('No repeating payments yet');
  expect(html).not.toContain('Next up');
  expect(html).not.toContain('<table');
});
