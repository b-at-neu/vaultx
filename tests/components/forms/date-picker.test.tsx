import { renderToString } from 'react-dom/server';

import { describe, expect, it } from 'vitest';

import { DatePicker } from '@/components/forms/date-picker';

describe('DatePicker', () => {
  it('shows the placeholder when empty', () => {
    expect(renderToString(<DatePicker onChange={() => {}} />)).toContain('Pick a date');
  });

  it('shows the formatted date when filled', () => {
    const html = renderToString(<DatePicker value={new Date(2026, 11, 20)} onChange={() => {}} />);
    expect(html).toContain('December 20th, 2026');
  });
});
