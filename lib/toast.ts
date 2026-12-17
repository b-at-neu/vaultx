import { toast } from 'sonner';

import { type ActionResult, isActionError } from '@/lib/actions/types';

const ACTION_DURATION_MS = 8000;

interface ToastResultOptions {
  success?: string;
  onUndo?: () => void | Promise<void>;
  onRetry?: () => void | Promise<void>;
}

export function toastResult<T>(
  result: ActionResult<T>,
  options: ToastResultOptions = {},
): result is Exclude<ActionResult<T>, { error: string }> {
  if (!isActionError(result)) {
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
