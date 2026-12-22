import { renderToStaticMarkup } from 'react-dom/server';

import { Wallet } from 'lucide-react';
import { describe, expect, it } from 'vitest';

import { EmptyState } from '@/components/features/empty-state';

describe('EmptyState', () => {
  it('renders title, description and action', () => {
    const html = renderToStaticMarkup(
      <EmptyState icon={Wallet} title="No accounts yet" description="Add one." action={<button>Add account</button>} />,
    );
    expect(html).toContain('No accounts yet');
    expect(html).toContain('Add one.');
    expect(html).toContain('<button>Add account</button>');
  });

  it('leaves out description and action when not given', () => {
    const html = renderToStaticMarkup(<EmptyState icon={Wallet} title="No accounts yet" />);
    expect(html).not.toContain('data-slot="empty-description"');
    expect(html).not.toContain('data-slot="empty-content"');
  });

  it('renders the icon hidden from assistive tech inside the icon media', () => {
    const html = renderToStaticMarkup(<EmptyState icon={Wallet} title="No accounts yet" />);
    expect(html).toMatch(/data-variant="icon"[^>]*><svg[^>]*aria-hidden="true"/);
  });
});
