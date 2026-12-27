import { renderToStaticMarkup } from 'react-dom/server';

import { expect, it } from 'vitest';

import { CurrencySelect } from '@/components/forms/currency-select';

it('shows only the code while closed', () => {
  const markup = renderToStaticMarkup(<CurrencySelect value="EUR" onChange={() => {}} />);

  expect(markup).toContain('EUR');
  expect(markup).not.toContain('Euro');
});
