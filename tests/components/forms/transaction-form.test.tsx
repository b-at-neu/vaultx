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
