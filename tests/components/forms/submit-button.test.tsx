import { renderToString } from 'react-dom/server';

import { Check } from 'lucide-react';
import { describe, expect, it } from 'vitest';

import { SubmitButton } from '@/components/forms/submit-button';

const render = (props: { pending?: boolean; disabled?: boolean }) =>
  renderToString(
    <SubmitButton icon={Check} pendingLabel="Saving…" {...props}>
      Save
    </SubmitButton>,
  );

describe('SubmitButton', () => {
  it('renders the label without a spinner when idle', () => {
    const html = render({});
    expect(html).toContain('Save');
    expect(html).not.toContain('animate-spin');
  });

  it('shows the pending label, spinner, and disabled state when pending', () => {
    const html = render({ pending: true });
    expect(html).toContain('Saving…');
    expect(html).toContain('disabled=""');
    expect(html).toContain('aria-busy="true"');
    expect(html).toContain('animate-spin');
  });

  it('keeps the normal label when only disabled', () => {
    const html = render({ disabled: true });
    expect(html).toContain('Save');
    expect(html).not.toContain('Saving…');
  });
});
