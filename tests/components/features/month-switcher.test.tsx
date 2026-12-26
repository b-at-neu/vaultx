import { renderToString } from 'react-dom/server';

import { describe, expect, it } from 'vitest';

import { MonthSwitcher } from '@/components/features/month-switcher';

describe('MonthSwitcher', () => {
  it('shows the month and links to the months around it', () => {
    const html = renderToString(<MonthSwitcher month="2026-06" />);
    expect(html).toContain('June 2026');
    expect(html).toContain('href="?month=2026-05"');
    expect(html).toContain('href="?month=2026-07"');
  });

  it('crosses year boundaries', () => {
    expect(renderToString(<MonthSwitcher month="2026-12" />)).toContain('href="?month=2027-01"');
    expect(renderToString(<MonthSwitcher month="2026-01" />)).toContain('href="?month=2025-12"');
  });
});
