import { renderToStaticMarkup } from 'react-dom/server';

import { expect, it } from 'vitest';

import { InitialsAvatar } from '@/components/features/initials-avatar';

it.each([
  ['Anna Maria Smith', false, 'AS'],
  ['jo', false, 'JO'],
  ['amazon', true, 'A'],
])('shows the initials of %s (square: %s)', (name, square, initials) => {
  const html = renderToStaticMarkup(<InitialsAvatar name={name} square={square} />);

  expect(html).toContain(`>${initials}</span>`);
  expect(html).toContain(square ? 'rounded-md' : 'rounded-full');
});
