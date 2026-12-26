import { expect, it } from 'vitest';

import { matchVendor } from '@/lib/vendor-match';

const vendors = [
  { name: 'Al', matchPatterns: [] },
  { name: 'Amazon', matchPatterns: ['AMZN', 'AMZN MKTP'] },
  { name: 'Nopa', matchPatterns: [] },
  { name: 'Mktp Store', matchPatterns: ['MKTP'] },
];

it('matches patterns anywhere and names only as whole words, ignoring case', () => {
  expect(matchVendor('amzn mktp us*2K4AB1C2', vendors)?.name).toBe('Amazon');
  expect(matchVendor('Dinner at nopa', vendors)?.name).toBe('Nopa');
  expect(matchVendor('Salad', vendors)).toBeUndefined();
  expect(matchVendor('', vendors)).toBeUndefined();
});

it('prefers the longest match', () => {
  expect(matchVendor('Al went to Nopa', vendors)?.name).toBe('Nopa');
});
