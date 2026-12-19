import { describe, expect, it } from 'vitest';

import currencies from '@/lib/currencies.json';
import {
  type CurrencyCode,
  DEFAULT_CURRENCY,
  formatMoney,
  fromMinorUnits,
  isSupportedCurrency,
  toMinorUnits,
} from '@/lib/money';

const cur = (code: string) => code as CurrencyCode;

describe('money', () => {
  it('has a well-formed currency table', () => {
    const codes = currencies.map(({ code }) => code);
    expect(new Set(codes).size).toBe(codes.length);
    expect(isSupportedCurrency(DEFAULT_CURRENCY)).toBe(true);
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
    expect(toMinorUnits(input, cur(code))).toBe(expected);
  });

  it.each([
    [-123456, 'USD', '-$1,234.56'],
    [1500, 'JPY', '¥1,500'],
    [1234, 'KWD', '1.234'],
  ])('round-trips and formats %i %s', (amount, code, shown) => {
    expect(toMinorUnits(fromMinorUnits(amount, cur(code)), cur(code))).toBe(
      amount,
    );
    expect(formatMoney(amount, cur(code))).toContain(shown);
  });

  it('rejects non-integer minor units', () => {
    expect(() => fromMinorUnits(1.5, DEFAULT_CURRENCY)).toThrow(RangeError);
  });
});
