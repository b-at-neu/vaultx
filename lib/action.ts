import type { z } from 'zod';

/** Expected, user-visible failure returned by a server action instead of a success value. */
export interface ErrorType {
  error: string;
}

/**
 * Narrows an action result to its error case.
 * @param result - the value an action returned
 * @returns true when the result is an `ErrorType`
 */
export function isErrorType<T>(result: T | ErrorType): result is ErrorType {
  return typeof result === 'object' && result !== null && 'error' in result && typeof result.error === 'string';
}

/**
 * Validates action input with a zod schema; never throws.
 * Intended use: `const parsed = parseInput(schema, input); if (isErrorType(parsed)) return parsed;`
 * @param schema - the zod schema to validate against
 * @param input - the untrusted input
 * @returns the parsed data, or an `ErrorType` with the first issue's message
 */
export function parseInput<S extends z.ZodType>(schema: S, input: unknown): z.infer<S> | ErrorType {
  const result = schema.safeParse(input);
  if (result.success) return result.data;
  return { error: result.error.issues[0]?.message || 'Invalid input.' };
}
