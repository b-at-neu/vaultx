import { renderToStaticMarkup } from 'react-dom/server';

import { expect, it } from 'vitest';

import { ToggleGroup } from '@/components/forms/toggle-group';

it('labels the group and marks only the chosen option', () => {
  const html = renderToStaticMarkup(
    <ToggleGroup
      label="Type"
      options={[
        { value: 'spending', label: 'Spending' },
        { value: 'income', label: 'Income' },
      ]}
      value="income"
      onChange={() => {}}
    />,
  );

  expect(html).toContain('aria-label="Type"');
  expect(html).toMatch(/aria-checked="false"[^>]*>Spending/);
  expect(html).toMatch(/aria-checked="true"[^>]*>Income/);
});
