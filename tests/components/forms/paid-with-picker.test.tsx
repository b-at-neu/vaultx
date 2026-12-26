import { renderToString } from 'react-dom/server';

import { describe, expect, it, vi } from 'vitest';

import { PaidWithPicker } from '@/components/forms/paid-with-picker';

const cards = [
  { id: 'credit', name: 'Amex Gold', currency: 'USD', accountId: null },
  { id: 'debit', name: 'Visa Debit', currency: 'USD', accountId: 'checking' },
];
const accounts = [{ id: 'checking', name: 'Checking', currency: 'USD' }];

const render = (value: { cardId: string | null; accountId: string | null } | null) =>
  renderToString(<PaidWithPicker cards={cards} accounts={accounts} value={value} onChange={() => {}} />);

describe('PaidWithPicker', () => {
  it('shows the placeholder for no value or an unknown id', () => {
    expect(render(null)).toContain('Choose how you paid');
    expect(render({ cardId: 'gone', accountId: null })).toContain('Choose how you paid');
  });

  it('shows the card rather than the linked account for a debit card', () => {
    const html = render({ cardId: 'debit', accountId: 'checking' });
    expect(html).toContain('Visa Debit');
    expect(html).not.toContain('Checking');
  });

  it('shows Cash when both ids are null', () => {
    const html = render({ cardId: null, accountId: null });
    expect(html).toContain('Cash');
    expect(html).not.toContain('Choose how you paid');
  });

  it('shows the placeholder rather than Cash when cash is off', () => {
    const value = { cardId: null, accountId: null };
    const html = renderToString(
      <PaidWithPicker cash={false} cards={cards} accounts={accounts} value={value} onChange={() => {}} />,
    );
    expect(html).toContain('Choose how you paid');
  });

  it.each([
    ['credit', { cardId: 'credit', accountId: null }],
    ['debit', { cardId: 'debit', accountId: 'checking' }],
    ['checking', { cardId: null, accountId: 'checking' }],
    ['cash', { cardId: null, accountId: null }],
  ])('maps picking %s to its ids', (picked, expected) => {
    const onChange = vi.fn();
    PaidWithPicker({ cards, accounts, value: null, onChange }).props.onValueChange(picked);
    expect(onChange).toHaveBeenCalledWith(expected);
  });

  it('ignores an empty selection', () => {
    const onChange = vi.fn();
    PaidWithPicker({ cards, accounts, value: null, onChange }).props.onValueChange('');
    expect(onChange).not.toHaveBeenCalled();
  });
});
