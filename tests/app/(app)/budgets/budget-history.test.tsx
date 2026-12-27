import { renderToStaticMarkup } from 'react-dom/server';

import { BudgetHistory } from '@/app/(app)/budgets/budget-history';
import { expect, it, vi } from 'vitest';

import { Dialog } from '@/components/ui/dialog';

vi.mock('@/prisma/services/budget', () => ({}));

const render = (limit: number, cycles: { status: 'frozen' | 'current' | 'override' | 'default'; spent: number }[]) =>
  renderToStaticMarkup(
    <Dialog open>
      <BudgetHistory
        budget={{
          id: 'b1',
          name: 'Dining',
          period: 'MONTH',
          currency: 'USD',
          amount: limit,
          category: null,
          cycles: cycles.map((cycle, month) => ({
            ...cycle,
            health: 'on-track',
            start: new Date(Date.UTC(2026, month, 1)),
            end: new Date(Date.UTC(2026, month + 1, 1)),
            limit,
            converted: [],
            unconverted: [],
          })),
        }}
      />
    </Dialog>,
  );

it('shows the state of each cycle and leaves untouched future cycles blank', () => {
  const html = render(10000, [
    { status: 'frozen', spent: 8400 },
    { status: 'current', spent: 9200 },
    { status: 'override', spent: 0 },
    { status: 'default', spent: 0 },
  ]);

  for (const text of ['Frozen', 'Current', 'Set for this month only', 'Uses default', '84%', '92%'])
    expect(html).toContain(text);
  expect(html.match(/—/g)).toHaveLength(2);
  expect(html).not.toContain('>0%<');
});

it('lets only current and future cycles be changed', () => {
  const html = render(10000, [
    { status: 'frozen', spent: 8400 },
    { status: 'current', spent: 9200 },
    { status: 'override', spent: 0 },
    { status: 'default', spent: 0 },
  ]);

  expect(html.match(/>Set limit</g)).toHaveLength(3);
  expect(html).toContain('Change default');
});

it('shows no percentage for a limit of 0', () => {
  const html = render(0, [{ status: 'current', spent: 500 }]);

  expect(html).toContain('$5.00');
  expect(html).not.toContain('%</span>');
});
