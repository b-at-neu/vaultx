export interface ActionError {
  error: string;
}

export type ActionResult<T = void> = T | ActionError;

export function isActionError<T>(
  result: ActionResult<T>,
): result is ActionError {
  return (
    typeof result === 'object' &&
    result !== null &&
    'error' in result &&
    typeof result.error === 'string'
  );
}
