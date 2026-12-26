import type { listAccounts } from '@/prisma/data/account';
import type { getBalances } from '@/prisma/data/balances';
import type { listCards } from '@/prisma/data/card';

const checking = { id: '0198c000-0000-7000-8000-000000000001', name: 'Checking', currency: 'USD' };
const savings = { id: '0198c000-0000-7000-8000-000000000002', name: 'Savings', currency: 'USD' };
const eurSavings = { id: '0198c000-0000-7000-8000-000000000003', name: 'EUR Savings', currency: 'EUR' };
const venmo = { id: '0198c000-0000-7000-8000-000000000004', name: 'Venmo', currency: 'USD' };
const sapphire = { id: '0198c000-0000-7000-8000-000000000005', name: 'Sapphire', currency: 'USD' };

export const accounts: Awaited<ReturnType<typeof listAccounts>> = [
  { ...checking, lastActivity: new Date('2026-12-16') },
  { ...savings, lastActivity: new Date('2026-12-01') },
  { ...eurSavings, lastActivity: new Date('2026-11-02') },
  { ...venmo, lastActivity: null },
];

export const cards: Awaited<ReturnType<typeof listCards>> = [
  { ...sapphire, type: 'CREDIT', account: null, lastActivity: new Date('2026-12-10') },
  {
    id: '0198c000-0000-7000-8000-000000000006',
    name: 'Chase Debit',
    type: 'DEBIT',
    currency: 'USD',
    account: { id: checking.id, name: checking.name },
    lastActivity: new Date('2026-12-16'),
  },
  {
    id: '0198c000-0000-7000-8000-000000000007',
    name: 'Revolut EUR',
    type: 'DEBIT',
    currency: 'EUR',
    account: { id: eurSavings.id, name: eurSavings.name },
    lastActivity: new Date('2026-11-02'),
  },
];

export const balances: Awaited<ReturnType<typeof getBalances>> = {
  accounts: [
    { ...checking, balance: 984020 },
    { ...savings, balance: 420000 },
    { ...eurSavings, balance: 92000 },
    { ...venmo, balance: 0 },
  ],
  cards: [{ ...sapphire, owed: 156000 }],
  netWorth: [
    { currency: 'EUR', amount: 92000 },
    { currency: 'USD', amount: 1248020 },
  ],
};
