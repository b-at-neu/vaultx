import { renderToStaticMarkup } from 'react-dom/server';

import { describe, expect, it } from 'vitest';

import currencies from '@/lib/currencies.json';
import { DEFAULT_CURRENCY, Money, minorUnitsToDecimalString, parseCurrency } from '@/lib/money';

describe('money', () => {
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
    [8000, 'USD', '80.00'],
    [-5, 'USD', '-0.05'],
    [1500, 'JPY', '1500'],
    [1234, 'KWD', '1.234'],
  ])('writes %i %s as %s', (amount, code, expected) => {
    expect(minorUnitsToDecimalString(amount, code)).toBe(expected);
  });

  it.each([
    [-123456, 'USD', '-$1,234.56'],
    [1500, 'JPY', '¥1,500'],
    [1234, 'KWD', '1.234'],
  ])('renders %i %s', (amount, code, shown) => {
    expect(renderToStaticMarkup(<Money amount={amount} currency={code} />)).toContain(shown);
  });

  it('rejects non-integer amounts and unknown currencies', () => {
    expect(() => renderToStaticMarkup(<Money amount={1.5} currency="USD" />)).toThrow(RangeError);
    expect(() => parseCurrency('1', 'XXY')).toThrow(RangeError);
  });
});
