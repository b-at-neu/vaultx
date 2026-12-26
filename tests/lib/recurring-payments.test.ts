import { expect, it } from 'vitest';

import { getNextDueDate } from '@/lib/recurring-payments';

const next = (start: string, interval: number, unit: 'DAY' | 'WEEK' | 'MONTH' | 'YEAR', after: string) =>
  getNextDueDate({ startDate: new Date(start), interval, unit }, new Date(after))
    .toISOString()
    .slice(0, 10);

it('steps by each unit and interval', () => {
  expect(next('2026-03-01', 1, 'DAY', '2026-03-01')).toBe('2026-03-02');
  expect(next('2026-03-01', 2, 'WEEK', '2026-03-10')).toBe('2026-03-15');
  expect(next('2026-03-15', 3, 'MONTH', '2026-04-01')).toBe('2026-06-15');
  expect(next('2026-03-15', 1, 'YEAR', '2026-03-15')).toBe('2027-03-15');
});

it('clamps to the end of a short month without drifting', () => {
  expect(next('2026-01-31', 1, 'MONTH', '2026-01-31')).toBe('2026-02-28');
  expect(next('2026-01-31', 1, 'MONTH', '2026-02-28')).toBe('2026-03-31');
  expect(next('2024-02-29', 1, 'YEAR', '2024-02-29')).toBe('2025-02-28');
  expect(next('2024-02-29', 1, 'YEAR', '2027-02-28')).toBe('2028-02-29');
});

it('returns the start date when it is still ahead', () => {
  expect(next('2026-05-01', 1, 'MONTH', '2026-01-10')).toBe('2026-05-01');
});
