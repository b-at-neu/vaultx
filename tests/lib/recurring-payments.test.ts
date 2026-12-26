import { expect, it } from 'vitest';

import { getNextDueDate } from '@/lib/recurring-payments';

it('clamps to the end of a short month without drifting', () => {
  const schedule = { startDate: new Date('2026-01-31'), interval: 1, unit: 'MONTH' as const };

  expect(getNextDueDate(schedule, new Date('2026-01-31'))).toEqual(new Date('2026-02-28'));
  expect(getNextDueDate(schedule, new Date('2026-02-28'))).toEqual(new Date('2026-03-31'));
});
