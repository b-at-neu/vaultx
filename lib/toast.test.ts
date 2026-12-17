import { toast } from 'sonner';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { toastResult } from '@/lib/toast';

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

beforeEach(() => {
  vi.clearAllMocks();
});

describe('toastResult success', () => {
  it('prefers result.message over options.success over the default', () => {
    toastResult({ ok: true, data: undefined, message: 'A' }, { success: 'B' });
    expect(toast.success).toHaveBeenLastCalledWith('A');
    toastResult({ ok: true, data: undefined }, { success: 'B' });
    expect(toast.success).toHaveBeenLastCalledWith('B');
    toastResult({ ok: true, data: undefined });
    expect(toast.success).toHaveBeenLastCalledWith('Saved');
  });

  it('adds Undo only when onUndo is passed', () => {
    const onUndo = vi.fn();
    toastResult({ ok: true, data: undefined }, { onUndo });
    expect(toast.success).toHaveBeenLastCalledWith('Saved', {
      action: { label: 'Undo', onClick: onUndo },
      duration: 8000,
    });
  });
});

describe('toastResult error', () => {
  it('shows the error, with Retry only when onRetry is passed', () => {
    toastResult({ ok: false, error: 'Nope' });
    expect(toast.error).toHaveBeenLastCalledWith('Nope');
    const onRetry = vi.fn();
    toastResult({ ok: false, error: 'Nope' }, { onRetry });
    expect(toast.error).toHaveBeenLastCalledWith('Nope', {
      action: { label: 'Retry', onClick: onRetry },
      duration: 8000,
    });
  });

  it('falls back when the error is empty', () => {
    toastResult({ ok: false, error: '' });
    expect(toast.error).toHaveBeenLastCalledWith(
      'Something went wrong. Please try again.',
    );
  });
});

describe('toastResult return value', () => {
  it('returns result.ok', () => {
    expect(toastResult({ ok: true, data: 1 })).toBe(true);
    expect(toastResult({ ok: false, error: 'x' })).toBe(false);
  });
});
