import { renderToStaticMarkup } from 'react-dom/server';

import { describe, expect, it } from 'vitest';

import currencies from '@/lib/currencies.json';
import {
  DEFAULT_CURRENCY,
  Money,
  digitsOf,
  isSplitEvenly,
  parseCurrency,
  splitEvenly,
  totalByCurrency,
} from '@/lib/money';

describe('money', () => {
  it('totals each currency with the default one first', () => {
    const amounts = ['GBP', 'USD', 'EUR', 'USD'].map((currency) => ({ currency, amount: 100 }));

    expect(totalByCurrency(amounts)).toEqual([
      { currency: 'USD', amount: 200 },
      { currency: 'EUR', amount: 100 },
      { currency: 'GBP', amount: 100 },
    ]);
  });

  it('has a well-formed currency table', () => {
    const codes = currencies.map(({ code }) => code);
    expect(new Set(codes).size).toBe(codes.length);
    expect(codes).toContain(DEFAULT_CURRENCY);
    for (const { code, digits } of currencies) {
      expect(code).toMatch(/^[A-Z]{3}$/);
      expect(Number.isInteger(digits) && digits >= 0 && digits <= 4).toBe(true);
      expect(() => new Intl.NumberFormat('en-US', { style: 'currency', currency: code })).not.toThrow();
    }
  });

  it.each([
    ['1,234.5', 'USD', 123450],
    ['.5', 'USD', 50],
    ['-0', 'USD', 0],
    ['1.234', 'KWD', 1234],
    ['', 'USD', null],
    ['$5', 'USD', null],
    ['1.234', 'USD', null],
    ['1.5', 'JPY', null],
  ])('parses %j as %s', (input, code, expected) => {
    expect(parseCurrency(input, code)).toBe(expected);
  });

  it.each([
    [-123456, 'USD', '-$1,234.56'],
    [1500, 'JPY', '¥1,500'],
    [1234, 'KWD', '1.234'],
  ])('renders %i %s', (amount, code, shown) => {
    expect(renderToStaticMarkup(<Money amount={amount} currency={code} />)).toContain(shown);
  });

  it.each([
    [8000, 2, [4000, 4000]],
    [100, 3, [34, 33, 33]],
    [NaN, 2, [NaN, NaN]],
  ])('splits %s evenly over %i', (total, count, expected) => {
    const splits = splitEvenly(Array(count).fill({ amount: 0 }), total);

    expect(splits.map(({ amount }) => amount)).toEqual(expected);
    expect(isSplitEvenly(splits, total)).toBe(true);
  });

  it.each([
    [[33, 34, 33], 100, true],
    [[5000, 3000], 8000, false],
  ])('tells whether %j of %i is even', (amounts, total, expected) => {
    const splits = amounts.map((amount) => ({ amount }));

    expect(isSplitEvenly(splits, total)).toBe(expected);
  });

  it('looks up the digits of a currency', () => {
    expect(['USD', 'JPY', 'KWD'].map(digitsOf)).toEqual([2, 0, 3]);
    expect(() => digitsOf('XXY')).toThrow(RangeError);
  });

  it('has a name for every currency', () => {
    const names = new Intl.DisplayNames('en', { type: 'currency' });
    for (const { code } of currencies) expect(names.of(code)).not.toBe(code);
  });

  it('rejects non-integer amounts and unknown currencies', () => {
    expect(() => renderToStaticMarkup(<Money amount={1.5} currency="USD" />)).toThrow(RangeError);
    expect(() => parseCurrency('1', 'XXY')).toThrow(RangeError);
  });
});
