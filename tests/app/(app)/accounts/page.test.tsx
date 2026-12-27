import { renderToString } from 'react-dom/server';

import AccountsPage from '@/app/(app)/accounts/page';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const { listAccounts, listCards, getBalances } = vi.hoisted(() => ({
  listAccounts: vi.fn(),
  listCards: vi.fn(),
  getBalances: vi.fn(),
}));
vi.mock('@/prisma/data/session', () => ({ requireUser: async () => ({ id: 'u1' }) }));
vi.mock('@/prisma/data/account', () => ({ listAccounts }));
vi.mock('@/prisma/data/card', () => ({ listCards }));
vi.mock('@/prisma/data/balances', () => ({ getBalances }));
vi.mock('@/prisma/services/account', () => ({
  createAccount: vi.fn(),
  updateAccount: vi.fn(),
  deleteAccount: vi.fn(),
}));
vi.mock('@/prisma/services/card', () => ({ createCard: vi.fn(), updateCard: vi.fn(), deleteCard: vi.fn() }));
vi.mock('@/prisma/data/transaction', () => ({ getTransactionOptions: vi.fn() }));
vi.mock('@/prisma/services/transaction', () => ({ createTransaction: vi.fn() }));
vi.mock('@/prisma/services/recurring-payment', () => ({ createRecurringPayment: vi.fn() }));

const checking = { id: 'a1', name: 'Checking', currency: 'USD' };
const eurSavings = { id: 'a2', name: 'EUR Savings', currency: 'EUR' };
const sapphire = { id: 'c1', name: 'Sapphire', currency: 'USD' };

const render = async () => renderToString(await AccountsPage()).replaceAll('<!-- -->', '');
const text = (html: string) => html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');

beforeEach(() => {
  vi.setSystemTime(new Date('2026-12-20'));
  listAccounts.mockResolvedValue([
    { ...checking, lastActivity: new Date('2026-12-16') },
    { ...eurSavings, lastActivity: null },
  ]);
  listCards.mockResolvedValue([
    { ...sapphire, type: 'CREDIT', account: null, lastActivity: new Date('2026-12-10') },
    { id: 'c2', name: 'Chase Debit', type: 'DEBIT', currency: 'USD', account: checking, lastActivity: null },
  ]);
  getBalances.mockResolvedValue({
    accounts: [
      { ...checking, balance: 984020 },
      { ...eurSavings, balance: 92000 },
    ],
    cards: [{ ...sapphire, owed: 156000 }],
    netWorth: [
      { currency: 'EUR', amount: 92000 },
      { currency: 'USD', amount: 828020 },
    ],
  });
});

afterEach(() => vi.useRealTimers());

describe('AccountsPage', () => {
  it("loads the signed-in user's data instead of sample data", async () => {
    expect(await render()).not.toContain('Sample data');
    expect(listAccounts).toHaveBeenCalledWith('u1');
    expect(listCards).toHaveBeenCalledWith('u1');
    expect(getBalances).toHaveBeenCalledWith('u1');
  });

  it('totals the main currency and puts other currencies in the subline', async () => {
    const page = text(await render());
    expect(page).toContain('In accounts $9,840.20 plus €920.00 in EUR');
    expect(page).toContain('Owed on credit cards $1,560.00 1 credit card');
    expect(page).toContain('Net worth $8,280.20 plus €920.00 in EUR');
  });

  it('words credit and debit cards differently', async () => {
    const page = text(await render());
    expect(page).toContain('$1,560.00 owed USD · updated Dec 10');
    expect(page).toContain('Uses Checking USD · purchases come out of Checking');
    expect(page).toContain('Chase Debit draws from this · updated Dec 16');
    expect(page).toContain('No activity yet');
  });

  it('enables the actions that open transfers and adjustments', async () => {
    const buttons = (await render()).match(/<button(?![^>]*\sdisabled="")[^>]*>.*?<\/button>/g)!.map(text);
    expect(buttons.filter((button) => button.includes('Move money'))).toHaveLength(1);
    expect(buttons.filter((button) => button.includes('Fix balance'))).toHaveLength(2);
    expect(buttons.filter((button) => button.includes('Pay off'))).toHaveLength(1);
  });

  it('gives each account and card one pencil to edit it', async () => {
    const page = await render();

    for (const name of ['Checking', 'EUR Savings', 'Sapphire', 'Chase Debit'])
      expect(page.split(`aria-label="Edit ${name}"`)).toHaveLength(2);
    expect(text(page)).not.toMatch(/ Edit /);
  });

  it('links Activity to the filtered transactions', async () => {
    expect(await render()).toContain('href="/transactions?month=all&amp;account=a1"');
  });

  it('shows empty states and zero totals without data', async () => {
    listAccounts.mockResolvedValue([]);
    listCards.mockResolvedValue([]);
    getBalances.mockResolvedValue({ accounts: [], cards: [], netWorth: [] });

    const page = text(await render());
    expect(page).toContain('No accounts yet');
    expect(page).toContain('No cards yet');
    expect(page).toContain('Net worth $0.00');
  });

  it('has one primary action, with data and without', async () => {
    const primary = async () => (await render()).split('data-variant="default"').length - 1;
    expect(await primary()).toBe(1);

    listAccounts.mockResolvedValue([]);
    listCards.mockResolvedValue([]);
    getBalances.mockResolvedValue({ accounts: [], cards: [], netWorth: [] });
    expect(await primary()).toBe(1);
  });

  it('asks for an account on a debit card without one', async () => {
    listCards.mockResolvedValue([
      { id: 'c3', name: 'Old Debit', type: 'DEBIT', currency: 'USD', account: null, lastActivity: null },
    ]);
    expect(text(await render())).toContain('No account linked USD · edit this card to choose an account');
  });
});
