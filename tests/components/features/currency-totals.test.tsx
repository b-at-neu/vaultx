import { renderToStaticMarkup } from 'react-dom/server';

import { expect, it } from 'vitest';

import { CurrencyTotals } from '@/components/features/currency-totals';

const text = (html: string) => html.replace(/<[^>]+>/g, '');

it('shows the first total even at zero and leaves out other zeros', () => {
  const totals = [
    { currency: 'USD', amount: 0 },
    { currency: 'EUR', amount: 500 },
    { currency: 'GBP', amount: 0 },
  ];

  expect(text(renderToStaticMarkup(<CurrencyTotals totals={totals} />))).toBe('$0.00plus €5.00 in EUR');
});

it('shows zero without totals', () => {
  expect(text(renderToStaticMarkup(<CurrencyTotals totals={[]} />))).toBe('$0.00');
});

it('colors each amount on its own', () => {
  const totals = [
    { currency: 'USD', amount: 100 },
    { currency: 'EUR', amount: -100 },
  ];
  const html = renderToStaticMarkup(
    <CurrencyTotals totals={totals} colorFor={(amount) => (amount < 0 ? 'text-destructive' : 'text-success')} />,
  );

  expect(html).toContain('<div class="text-success">');
  expect(html).toContain('<span class="text-destructive">');
});
