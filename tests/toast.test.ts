import { toast } from 'sonner';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { handleError, toastResult } from '@/lib/toast';

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

beforeEach(() => {
  vi.clearAllMocks();
});

describe('handleError', () => {
  it('toasts exceptions but not Next.js redirects', () => {
    handleError({ reason: { digest: 'NEXT_REDIRECT;replace;/' } } as PromiseRejectionEvent);
    expect(toast.error).not.toHaveBeenCalled();
    handleError({ reason: new Error('boom') } as PromiseRejectionEvent);
    expect(toast.error).toHaveBeenCalledWith('Something went wrong. Please try again.');
  });
});

describe('toastResult', () => {
  it('treats { error } as a failure and anything else as success', () => {
    expect(toastResult({ error: 'Nope' })).toBe(false);
    expect(toast.error).toHaveBeenLastCalledWith('Nope');
    expect(toastResult({ id: 1 })).toBe(true);
    expect(toastResult(undefined)).toBe(true);
    expect(toast.success).toHaveBeenCalledTimes(2);
  });

  it('falls back when the error is empty', () => {
    toastResult({ error: '' });
    expect(toast.error).toHaveBeenLastCalledWith('Something went wrong. Please try again.');
  });
});
