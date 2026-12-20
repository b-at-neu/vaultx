import { toast } from 'sonner';

export interface ErrorType {
  error: string;
}

const ACTION_DURATION_MS = 8000;

interface ToastResultOptions {
  success?: string;
  onUndo?: () => void | Promise<void>;
  onRetry?: () => void | Promise<void>;
}

export function isErrorType<T>(result: T | ErrorType): result is ErrorType {
  return (
    typeof result === 'object' &&
    result !== null &&
    'error' in result &&
    typeof result.error === 'string'
  );
}

export function toastResult<T>(
  result: T | ErrorType,
  options: ToastResultOptions = {},
): result is T {
  if (!isErrorType(result)) {
    const message = options.success ?? 'Saved';
    if (options.onUndo)
      toast.success(message, {
        action: { label: 'Undo', onClick: options.onUndo },
        duration: ACTION_DURATION_MS,
      });
    else toast.success(message);
    return true;
  }

  const message = result.error || 'Something went wrong. Please try again.';
  if (options.onRetry)
    toast.error(message, {
      action: { label: 'Retry', onClick: options.onRetry },
      duration: ACTION_DURATION_MS,
    });
  else toast.error(message);
  return false;
}
