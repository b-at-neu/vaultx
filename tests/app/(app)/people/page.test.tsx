import { renderToStaticMarkup } from 'react-dom/server';

import PeoplePage from '@/app/(app)/people/page';
import { expect, it, vi } from 'vitest';

const data = vi.hoisted(() => ({ listPeople: vi.fn(), listLinkRequests: vi.fn() }));
vi.mock('@/prisma/data/session', () => ({ requireUser: async () => ({ id: 'u1', email: 'me@example.com' }) }));
vi.mock('@/prisma/data/person', () => ({ ...data, getSelfPerson: async () => ({ id: 'self' }) }));
vi.mock('@/prisma/data/account', () => ({ listAccounts: async () => [] }));
vi.mock('@/prisma/services/person', () => ({ unlinkPerson: vi.fn() }));
vi.mock('@/prisma/services/transaction', () => ({ createTransaction: vi.fn() }));

const render = async (people: unknown[], person?: string, requests: unknown[] = []) => {
  data.listPeople.mockResolvedValue(people);
  data.listLinkRequests.mockResolvedValue(requests);
  const html = renderToStaticMarkup(await PeoplePage({ searchParams: Promise.resolve({ person }) }));
  return html.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ');
};

const person = { id: 'p1', name: 'Alex', email: null, isLinked: false, balances: [], history: [] };
const item = {
  transactionDate: new Date('2020-03-04'),
  type: 'EXPENSE',
  description: 'Dinner',
  currency: 'USD',
  amount: 8000,
  paidByYou: true,
  effect: 4000,
  balance: 4000,
  isRecurring: false,
};

it('shows each status and signed balances per currency', async () => {
  const text = await render(
    [
      {
        ...person,
        isLinked: true,
        balances: [
          { currency: 'EUR', amount: -1200 },
          { currency: 'USD', amount: 4100 },
        ],
      },
      { ...person, id: 'p2', name: 'Jo', email: 'jo@example.com' },
      { ...person, id: 'p3', name: 'Mia', email: 'mia@example.com' },
      { ...person, id: 'p4', name: 'Priya' },
    ],
    undefined,
    [{ id: 'r1', name: 'Jo', email: 'jo@example.com' }],
  );

  for (const status of ['Linked', 'Wants to link', 'Invite sent', 'Not linked', 'Settled'])
    expect(text).toContain(status);
  expect(text).toContain('+$41.00');
  expect(text).toContain('-€12.00');
  expect(text).toContain('Alex owes you $41.00');
  expect(text).toContain('you owe €12.00');
});

it('picks the person from the URL and renders only their history', async () => {
  const people = [
    { ...person, history: [{ ...item, id: 't1', description: 'Groceries' }] },
    { ...person, id: 'p2', name: 'Sam', history: [{ ...item, id: 't2', description: 'Cinema' }] },
  ];

  const chosen = await render(people, 'p2');
  expect(chosen).toContain('History with Sam');
  expect(chosen).toContain('Cinema');
  expect(chosen).not.toContain('Groceries');

  expect(await render(people, 'unknown')).toContain('History with Alex');
});

it('words the ledger for each kind of row', async () => {
  const text = await render([
    {
      ...person,
      history: [
        { ...item, id: 't1', isRecurring: true },
        { ...item, id: 't2', paidByYou: false, amount: 6000, effect: -3000, balance: -500 },
        { ...item, id: 't3', type: 'REFUND', effect: -1000 },
        { ...item, id: 't4', type: 'SETTLEMENT', description: 'Venmo', paidByYou: false, balance: 0 },
      ],
    },
  ]);

  expect(text).toContain('Repeating · You paid $80.00 · Alex&#x27;s part $40.00');
  expect(text).toContain('Alex paid $60.00 · your part $30.00');
  expect(text).toContain('You received $80.00');
  expect(text).toContain('Payback from Alex');
  expect(text).toContain('Venmo');
  expect(text).toContain('owes $40.00');
  expect(text).toContain('you owe $5.00');
  expect(text).toContain('settled');
  expect(text).toContain('Mar 4, 2020');
});

it('shows a link request above the empty state', async () => {
  const text = await render([], undefined, [{ id: 'r1', name: 'Jo', email: 'jo@example.com' }]);

  expect(text).toContain('Jo wants to link with you');
  expect(text).toContain('No people yet');
});
