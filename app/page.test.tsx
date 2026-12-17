import { renderToString } from 'react-dom/server';

import HomePage from '@/app/page';
import { describe, expect, it } from 'vitest';

describe('HomePage', () => {
  it('renders VaultX', () => {
    expect(renderToString(<HomePage />)).toContain('VaultX');
  });
});
