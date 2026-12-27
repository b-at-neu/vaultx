import { renderToStaticMarkup } from 'react-dom/server';

import { TransactionDetails } from '@/app/(app)/transactions/transaction-details';
import { expect, it, vi } from 'vitest';

import type { ViewerTransaction } from '@/prisma/data/transaction';

import { Dialog } from '@/components/ui/dialog';

vi.mock('@/prisma/services/transaction', () => ({ deleteTransaction: vi.fn() }));
vi.mock('@/prisma/services/recurring-payment', () => ({}));

const render = (values: {
  isOwner: boolean;
  paidBy: { name: string; isYou: boolean; isLinked: boolean };
  type?: 'SETTLEMENT';
  splits?: object[];
}) => {
  const transaction = {
    id: 't1',
    type: 'EXPENSE',
    description: 'Dinner',
    transactionDate: new Date('2026-03-10'),
    amount: 100,
    currency: 'USD',
    splits: [],
    ...values,
  } as unknown as ViewerTransaction;

  return renderToStaticMarkup(
    <Dialog>
      <TransactionDetails
        transaction={transaction}
        options={new Promise(() => {})}
        categories={[]}
        accounts={[{ id: 'a1', name: 'Checking', currency: 'USD' }]}
      />
    </Dialog>,
  );
};

it('offers delete, duplicate and edit on your own transaction', () => {
  const markup = render({ isOwner: true, paidBy: { name: 'Me', isYou: true, isLinked: true } });

  for (const text of ['Delete', 'Duplicate', 'Edit']) expect(markup).toContain(text);
});

it('explains why a linked payer’s transaction can only be deleted', () => {
  const markup = render({ isOwner: true, paidBy: { name: 'Alex', isYou: false, isLinked: true } });

  expect(markup).toContain('because Alex paid it');
  expect(markup).toContain('Delete');
  expect(markup).not.toContain('Duplicate</button>');
});

it('has no actions on someone else’s transaction', () => {
  const markup = render({ isOwner: false, paidBy: { name: 'Alex', isYou: false, isLinked: true } });

  expect(markup).not.toContain('Delete');
});

it('lets you categorize your part of someone else’s transaction', () => {
  const part = { id: 's1', amount: 100, isYou: true, person: { name: 'Me' }, categories: [] };
  const markup = render({ isOwner: false, paidBy: { name: 'Alex', isYou: false, isLinked: true }, splits: [part] });

  expect(markup).toContain('Only you can see your categories.');
});

it('lets you choose the account for a payback you received', () => {
  const markup = render({ type: 'SETTLEMENT', isOwner: false, paidBy: { name: 'Alex', isYou: false, isLinked: true } });

  expect(markup).toContain('Received into');
});
