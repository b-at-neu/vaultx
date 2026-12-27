import { renderToStaticMarkup } from 'react-dom/server';

import { expect, it, vi } from 'vitest';

import { TransactionForm } from '@/components/forms/transaction-form';
import { Dialog } from '@/components/ui/dialog';

vi.mock('@/prisma/services/transaction', () => ({ createTransaction: vi.fn() }));
vi.mock('@/prisma/services/recurring-payment', () => ({ createRecurringPayment: vi.fn() }));

const options = { selfId: 'me', people: [], cards: [], accounts: [], categories: [], vendors: [] };

it('starts as an expense on the first page', () => {
  const markup = renderToStaticMarkup(
    <Dialog>
      <TransactionForm options={options} onClose={() => {}} />
    </Dialog>,
  );

  for (const text of ['Expense', 'Income', 'Transfer', 'Refund', 'Adjustment', 'What was it for?', 'Paid with'])
    expect(markup).toContain(text);
  for (const text of ['Paid by', 'Vendor', 'Notes', 'More options', 'Amount in USD']) expect(markup).toContain(text);
  expect(markup).not.toContain('Split with others');
});

const owned = {
  ...options,
  accounts: [{ id: 'a1', name: 'Checking', currency: 'USD' }],
  cards: [{ id: 'c1', name: 'Sapphire', currency: 'USD', type: 'CREDIT' }],
} as unknown as typeof options;

const renderStart = (start: React.ComponentProps<typeof TransactionForm>['start']) =>
  renderToStaticMarkup(
    <Dialog>
      <TransactionForm options={owned} onClose={() => {}} start={start} />
    </Dialog>,
  );

it('starts a pay-off with the amount owed and no type buttons', () => {
  const markup = renderStart({ type: 'TRANSFER', description: 'Card payment', cardId: 'c1', amount: 156000 });

  for (const text of ['value="1560.00"', 'value="Card payment"', 'From', 'Sapphire']) expect(markup).toContain(text);
  expect(markup).not.toContain('Adjustment');
});

it('starts a balance fix with the current balance and no account picker', () => {
  const markup = renderStart({ type: 'ADJUSTMENT', description: 'Balance fix', accountId: 'a1', balance: 984020 });

  for (const text of ['Correct balance', 'VaultX shows', '$9,840.20', 'Money in it', 'Overdrawn', 'Note'])
    expect(markup).toContain(text);
  expect(markup).not.toContain('Card or account');
  expect(markup).not.toContain('What was it for?');
});

it('starts a repeating payment on More options with Repeats on', () => {
  const markup = renderToStaticMarkup(
    <Dialog>
      <TransactionForm options={options} onClose={() => {}} repeating />
    </Dialog>,
  );

  for (const text of ['Repeat this transaction', 'aria-checked="true"', 'Repeats every', 'Never', 'Back'])
    expect(markup).toContain(text);
  expect(markup).not.toContain('What was it for?');
});
