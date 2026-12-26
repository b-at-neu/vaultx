import { renderToStaticMarkup } from 'react-dom/server';

import { describe, expect, it } from 'vitest';

import { SplitEditor } from '@/components/forms/split-editor';

const split = (personId: string, amount: number) => ({ personId, amount, description: null, categoryIds: [] });

const render = (value: ReturnType<typeof split>[]) =>
  renderToStaticMarkup(
    <SplitEditor
      value={value}
      onChange={() => {}}
      total={8000}
      currency="USD"
      selfId="me"
      persons={[{ id: 'alex', name: 'Alex' }]}
      othersOweYou
    />,
  );

const textOf = (markup: string) => markup.replace(/<[^>]+>/g, '');

describe('SplitEditor', () => {
  it('has no amount fields while only the user has a split', () => {
    const markup = render([split('me', 8000)]);

    expect(textOf(markup)).toContain('Add the people who share this.');
    expect(markup).not.toContain('Amount for');
  });

  it('offers editable amounts for an even split', () => {
    const markup = render([split('me', 4000), split('alex', 4000)]);

    expect(markup).toContain('aria-label="Amount for Alex in USD"');
    expect(textOf(markup)).toContain('Split evenly (Alex owes you)');
  });

  it('is not fully assigned while an amount is empty', () => {
    const text = textOf(render([split('me', 5000), split('alex', 3000), split('sam', NaN)]));

    expect(text).toContain('$0.00 left');
    expect(text).not.toContain('All assigned');
    expect(text).not.toContain('owe');
  });

  it.each([
    [2000, '$20.00 left'],
    [4500, '$5.00 over'],
  ])('shows the difference when Alex has %i', (amount, difference) => {
    expect(textOf(render([split('me', 4000), split('alex', amount)]))).toContain(difference);
  });
});
