import { renderToStaticMarkup } from 'react-dom/server';

import { SplitSummary } from '@/app/(app)/transactions/transaction-fields';
import { expect, it } from 'vitest';

const you = { id: 'me', name: 'Sam', isYou: true };
const alex = { id: 'alex', name: 'Alex', isYou: false };
const part = (person: typeof you) => ({ id: `s-${person.id}`, amount: 4000, person, isYou: person.isYou });

it.each([
  ['nothing without splits', {}, '—'],
  ['nothing for your own single part', { splits: [part(you)] }, '—'],
  ['your part of a bill Alex paid', { paidBy: alex, splits: [part(you)] }, 'Your part $40.00'],
  ['one person', { splits: [part(alex)] }, 'Alex $40.00'],
  ['two people', { splits: [part(you), part(alex)] }, 'You $40.00 · Alex $40.00'],
  ['a count otherwise', { splits: [part(alex), part(alex), part(you)] }, '3 splits'],
])('summarises %s', (_, overrides, expected) => {
  const transaction = {
    type: 'EXPENSE',
    currency: 'USD',
    paidBy: you,
    splits: [],
    ...overrides,
  } as unknown as Parameters<typeof SplitSummary>[0]['transaction'];

  const html = renderToStaticMarkup(<SplitSummary transaction={transaction} />);

  expect(html.replace(/<[^>]+>/g, '')).toBe(expected);
});
