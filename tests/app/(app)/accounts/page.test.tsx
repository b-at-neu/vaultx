import { renderToString } from 'react-dom/server';

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/prisma/services/account', () => ({
  createAccount: vi.fn(),
  updateAccount: vi.fn(),
  deleteAccount: vi.fn(),
}));
vi.mock('@/prisma/services/card', () => ({ createCard: vi.fn(), updateCard: vi.fn(), deleteCard: vi.fn() }));

const render = async () => {
  const { default: AccountsPage } = await import('@/app/(app)/accounts/page');
  return renderToString(<AccountsPage />).replaceAll('<!-- -->', '');
};
const text = (html: string) => html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');

beforeEach(() => {
  vi.resetModules();
  vi.setSystemTime(new Date('2026-12-20'));
});

afterEach(() => {
  vi.doUnmock('@/app/(app)/accounts/mock-data');
  vi.useRealTimers();
});

describe('AccountsPage', () => {
  it('totals the main currency and puts other currencies in the subline', async () => {
    const page = text(await render());
    expect(page).toContain('In accounts $14,040.20 plus €920.00 in EUR');
    expect(page).toContain('Owed on credit cards $1,560.00 1 credit card');
    expect(page).toContain('Net worth $12,480.20 plus €920.00 in EUR');
  });

  it('words credit and debit cards differently', async () => {
    const page = text(await render());
    expect(page).toContain('$1,560.00 owed USD · updated Dec 10');
    expect(page).toContain('Uses Checking USD · purchases come out of Checking');
    expect(page).toContain('Chase Debit draws from this · updated Dec 16');
    expect(page).toContain('No activity yet');
  });

  it('disables the actions that need transfers and adjustments', async () => {
    const buttons = (await render()).match(/<button[^>]*\sdisabled=""[^>]*>.*?<\/button>/g)!.map(text);
    expect(buttons.filter((button) => button.includes('Move money'))).toHaveLength(1);
    expect(buttons.filter((button) => button.includes('Fix balance'))).toHaveLength(4);
    expect(buttons.filter((button) => button.includes('Pay off'))).toHaveLength(1);
  });

  it('links Activity to the filtered transactions', async () => {
    expect(await render()).toContain('href="/transactions?month=all&amp;account=0198c000-0000-7000-8000-000000000001"');
  });

  it('shows empty states and zero totals without data', async () => {
    vi.doMock('@/app/(app)/accounts/mock-data', () => ({
      accounts: [],
      cards: [],
      balances: { accounts: [], cards: [], netWorth: [] },
    }));
    const page = text(await render());
    expect(page).toContain('No accounts yet');
    expect(page).toContain('No cards yet');
    expect(page).toContain('Net worth $0.00');
  });

  it('asks for an account on a debit card without one', async () => {
    vi.doMock('@/app/(app)/accounts/mock-data', () => ({
      accounts: [],
      cards: [{ id: '1', name: 'Old Debit', type: 'DEBIT', currency: 'USD', account: null, lastActivity: null }],
      balances: { accounts: [], cards: [], netWorth: [] },
    }));
    expect(text(await render())).toContain('No account linked USD · edit this card to choose an account');
  });
});
