import { renderToStaticMarkup } from 'react-dom/server';

import { describe, expect, it } from 'vitest';

import currencies from '@/lib/currencies.json';
import {
  DEFAULT_CURRENCY,
  Money,
  minorUnitsToDecimalString,
  toMinorUnits,
} from '@/lib/money';

describe('money', () => {
  it('has a well-formed currency table', () => {
    const codes = currencies.map(({ code }) => code);
    expect(new Set(codes).size).toBe(codes.length);
    expect(codes).toContain(DEFAULT_CURRENCY);
    for (const { code, digits } of currencies) {
      expect(code).toMatch(/^[A-Z]{3}$/);
      expect(Number.isInteger(digits) && digits >= 0 && digits <= 4).toBe(true);
      expect(
        () =>
          new Intl.NumberFormat('en-US', { style: 'currency', currency: code }),
      ).not.toThrow();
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
    expect(toMinorUnits(input, code)).toBe(expected);
  });

  it.each([
    [-123456, 'USD', '-$1,234.56'],
    [1500, 'JPY', '¥1,500'],
    [1234, 'KWD', '1.234'],
  ])('round-trips and renders %i %s', (amount, code, shown) => {
    expect(toMinorUnits(minorUnitsToDecimalString(amount, code), code)).toBe(
      amount,
    );
    expect(
      renderToStaticMarkup(<Money amount={amount} currency={code} />),
    ).toContain(shown);
  });

  it('rejects non-integer amounts and unknown currencies', () => {
    expect(() => minorUnitsToDecimalString(1.5, DEFAULT_CURRENCY)).toThrow(
      RangeError,
    );
    expect(() => toMinorUnits('1', 'XXY')).toThrow(RangeError);
  });
});
