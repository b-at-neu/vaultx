import { toast } from 'sonner';

import { type ErrorType, isErrorType } from '@/lib/action';

const ACTION_DURATION_MS = 8000;

interface ToastResultOptions {
  success?: string;
  onUndo?: () => void | Promise<void>;
  onRetry?: () => void | Promise<void>;
}

/**
 * Global handler for exceptions thrown outside rendering, such as a server action failing in a form or dialog.
 * @param event - the window's unhandled rejection event
 */
export function handleError({ reason }: PromiseRejectionEvent) {
  // Server actions that redirect also reject; Next.js handles those itself.
  if (reason?.digest?.startsWith('NEXT_REDIRECT')) return;

  toast.error('Something went wrong. Please try again.');
}

export function toastResult<T>(result: T | ErrorType, options: ToastResultOptions = {}): result is T {
  if (!isErrorType(result)) {
    const message = options.success ?? 'Saved';
    if (options.onUndo)
      toast.success(message, { action: { label: 'Undo', onClick: options.onUndo }, duration: ACTION_DURATION_MS });
    else toast.success(message);
    return true;
  }

  const message = result.error || 'Something went wrong. Please try again.';
  if (options.onRetry)
    toast.error(message, { action: { label: 'Retry', onClick: options.onRetry }, duration: ACTION_DURATION_MS });
  else toast.error(message);
  return false;
}
