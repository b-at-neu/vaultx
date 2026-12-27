import { renderToStaticMarkup } from 'react-dom/server';

import { describe, expect, it } from 'vitest';

import { AmountInput } from '@/components/forms/amount-input';

describe('AmountInput', () => {
  it.each([
    [8000, 'USD', ['value="80.00"', '>$<', '>USD<']],
    [1500, 'JPY', ['value="1500"', '>¥<']],
    [1234, 'KWD', ['value="1.234"', '>KWD<']],
    [null, 'USD', ['value=""', 'placeholder="0.00"']],
    [NaN, 'USD', ['value=""']],
  ])('renders %s %s', (value, currency, expected) => {
    const markup = renderToStaticMarkup(<AmountInput value={value} currency={currency} onChange={() => {}} />);

    for (const part of expected) expect(markup).toContain(part);
    // The code is not repeated when it is also the symbol.
    expect(markup.split(`>${currency}<`)).toHaveLength(2);
  });
});
