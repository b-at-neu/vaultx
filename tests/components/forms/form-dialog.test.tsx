import { renderToStaticMarkup } from 'react-dom/server';
import { useForm } from 'react-hook-form';

import { Plus } from 'lucide-react';
import { expect, it, vi } from 'vitest';

import { FormDialogFooter } from '@/components/forms/form-dialog';
import { Dialog } from '@/components/ui/dialog';
import { Form } from '@/components/ui/form';

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

function Footer(props: Omit<React.ComponentProps<typeof FormDialogFooter>, 'onClose'>) {
  const form = useForm();

  return (
    <Dialog>
      <Form {...form}>
        <FormDialogFooter onClose={() => {}} {...props} />
      </Form>
    </Dialog>
  );
}

const render = (props: React.ComponentProps<typeof Footer> = {}) =>
  renderToStaticMarkup(<Footer {...props} />).replace(/<[^>]*>/g, ' ');

it('saves by default, without Delete', () => {
  const text = render();

  expect(text).toContain('Cancel');
  expect(text).toContain('Save');
  expect(text).not.toContain('Delete');
});

it('takes its own submit label', () => {
  const text = render({ submit: { icon: Plus, label: 'Add account', pendingLabel: 'Adding…' } });

  expect(text).toContain('Add account');
  expect(text).not.toContain('Save');
});

it('offers Delete only with onDelete', () => {
  const onDelete = { title: 'Delete it?', description: '', success: 'Deleted', action: async () => ({}) };

  expect(render({ onDelete })).toContain('Delete');
});
