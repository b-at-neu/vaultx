import { renderToStaticMarkup } from 'react-dom/server';

import { expect, it } from 'vitest';

import { SectionCard } from '@/components/features/section-card';

it('titles the section with a heading, and shows the link only when given', () => {
  const plain = renderToStaticMarkup(<SectionCard title="Devices">content</SectionCard>);
  const linked = renderToStaticMarkup(
    <SectionCard title="People" link={{ href: '/people', label: 'Settle up' }}>
      content
    </SectionCard>,
  );

  expect(plain).toMatch(/<h2[^>]*>Devices<\/h2>/);
  expect(plain).not.toContain('<a');
  expect(linked).toContain('href="/people"');
});
