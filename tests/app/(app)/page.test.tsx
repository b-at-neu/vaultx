import { renderToString } from 'react-dom/server';

import HomePage from '@/app/(app)/page';
import { describe, expect, it } from 'vitest';

describe('HomePage', () => {
  it('renders the Home placeholder', () => {
    const html = renderToString(<HomePage />);
    expect(html).toContain('Home');
    expect(html).toContain('Your money at a glance.');
  });
});
