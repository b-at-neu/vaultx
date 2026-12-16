import { describe, expect, it } from 'vitest';

import { formatCurrency } from './format-currency';

describe('formatCurrency', () => {
  it('formats a positive amount', () => {
    expect(formatCurrency(1234.5)).toBe('$1,234.50');
  });

  it('formats zero', () => {
    expect(formatCurrency(0)).toBe('$0.00');
  });

  it('formats a negative amount', () => {
    expect(formatCurrency(-5)).toBe('-$5.00');
  });

  it('formats a non-USD currency', () => {
    expect(formatCurrency(10, 'EUR')).toBe('€10.00');
  });
});
