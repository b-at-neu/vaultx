import { renderToStaticMarkup } from 'react-dom/server';

import { describe, expect, it } from 'vitest';

import { StatCard } from '@/components/features/stat-card';

describe('StatCard', () => {
  it('renders label, value, badge, and subline', () => {
    const html = renderToStaticMarkup(
      <StatCard label="Net worth" value="$12,480" badge={<span>USD</span>} subline="Accounts minus card balances" />,
    );
    expect(html).toContain('Net worth');
    expect(html).toContain('$12,480');
    expect(html).toContain('USD');
    expect(html).toContain('Accounts minus card balances');
  });

  it('omits the badge wrapper when badge is not provided', () => {
    const html = renderToStaticMarkup(<StatCard label="Owed to you" value="$186" />);
    expect(html).toContain('Owed to you');
    expect(html).not.toContain('shrink-0');
  });

  it('omits the subline when subline is not provided', () => {
    const html = renderToStaticMarkup(<StatCard label="Net worth" value="$12,480" />);
    expect(html).not.toContain('"text-muted-foreground text-sm"');
  });

  it('renders a ReactNode value', () => {
    const html = renderToStaticMarkup(
      <StatCard label="You owe" value={<span className="text-destructive">$450</span>} />,
    );
    expect(html).toContain('$450');
    expect(html).toContain('text-destructive');
  });
});
