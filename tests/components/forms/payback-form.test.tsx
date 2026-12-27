import { renderToStaticMarkup } from 'react-dom/server';

import { expect, it, vi } from 'vitest';

import { PaybackForm } from '@/components/forms/payback-form';
import { Dialog } from '@/components/ui/dialog';

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock('@/prisma/services/transaction', () => ({ createTransaction: vi.fn(), updateTransaction: vi.fn() }));

it('is prefilled with the open amount', () => {
  const markup = renderToStaticMarkup(
    <Dialog>
      <PaybackForm
        person={{ id: 'sam', name: 'Sam', isLinked: false }}
        selfId="me"
        balances={[{ currency: 'JPY', amount: 1500 }]}
        accounts={[]}
        onClose={() => {}}
      />
    </Dialog>,
  );

  expect(markup).toContain('value="1500"');
});
