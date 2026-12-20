import { describe, expect, it } from 'vitest';
import { z } from 'zod';

import { isErrorType, parseInput } from '@/lib/action';

const schema = z.object({ name: z.string().min(1, 'Enter a name') });

describe('parseInput', () => {
  it('returns the data for valid input', () => {
    expect(parseInput(schema, { name: 'Ada' })).toEqual({ name: 'Ada' });
  });

  it('returns the schema message for invalid input', () => {
    expect(parseInput(schema, { name: '' })).toEqual({ error: 'Enter a name' });
  });
});

describe('isErrorType', () => {
  it('is true only for objects with a string error', () => {
    expect(isErrorType({ error: 'x' })).toBe(true);
    expect(isErrorType({ id: 1 })).toBe(false);
    expect(isErrorType(undefined)).toBe(false);
    expect(isErrorType({ error: 1 })).toBe(false);
  });
});
