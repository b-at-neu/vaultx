import { renderToString } from 'react-dom/server';

import { describe, expect, it, vi } from 'vitest';

import { ConfirmDialog } from '@/components/features/confirm-dialog';
import { Button } from '@/components/ui/button';

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

describe('ConfirmDialog', () => {
  it('renders the trigger in the output', () => {
    const html = renderToString(
      <ConfirmDialog
        trigger={<Button variant="destructive">Delete</Button>}
        title="Delete category?"
        onConfirm={async () => ({ id: '1' })}
      />,
    );
    expect(html).toContain('Delete');
  });

  it('renders with a custom confirm label', () => {
    const html = renderToString(
      <ConfirmDialog
        trigger={<Button variant="destructive">Remove</Button>}
        title="Remove item?"
        confirmLabel="Remove"
        onConfirm={async () => ({ id: '1' })}
      />,
    );
    expect(html).toContain('Remove');
  });
});
