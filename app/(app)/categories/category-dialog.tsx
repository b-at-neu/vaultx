'use client';

import { useForm } from 'react-hook-form';

import { zodResolver } from '@hookform/resolvers/zod';
import { Plus } from 'lucide-react';
import type { z } from 'zod';

import { createCategory, deleteCategory, updateCategory } from '@/prisma/services/category';

import { toastResult } from '@/lib/toast';
import { type CategoryInput, categorySchema } from '@/lib/validations';

import { FormDialog, FormDialogFooter } from '@/components/forms/form-dialog';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Input } from '@/components/ui/input';

type Category = { id: string; name: string; description: string | null; hasBudgets: boolean };

export function CategoryDialog({ trigger, category }: { trigger: React.ReactNode; category?: Category }) {
  return (
    <FormDialog trigger={trigger} title={category ? 'Edit category' : 'Add category'}>
      {(close) => <CategoryForm category={category} onClose={close} />}
    </FormDialog>
  );
}

function CategoryForm({ category, onClose }: { category?: Category; onClose: () => void }) {
  const form = useForm<z.input<typeof categorySchema>, unknown, CategoryInput>({
    resolver: zodResolver(categorySchema),
    defaultValues: { name: category?.name ?? '', description: category?.description ?? '' },
  });

  const onSubmit = form.handleSubmit(async (values) => {
    const result = category ? await updateCategory(category.id, values) : await createCategory(values);
    if (toastResult(result, { success: category ? 'Category saved' : 'Category added' })) onClose();
  });

  return (
    <Form {...form}>
      <form onSubmit={onSubmit} noValidate className="grid gap-4">
        <FormField
          control={form.control}
          name="name"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Name</FormLabel>
              <FormControl>
                <Input placeholder="Groceries" {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="description"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Description (optional)</FormLabel>
              <FormControl>
                <Input placeholder="Supermarkets and markets" {...field} value={field.value ?? ''} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormDialogFooter
          onClose={onClose}
          submit={category ? undefined : { icon: Plus, label: 'Add category', pendingLabel: 'Adding…' }}
          disabled={!!category && !form.formState.isDirty}
          onDelete={
            category && {
              title: `Delete ${category.name}?`,
              description: `It disappears from this list and from pickers. Past transactions still show it.${
                category.hasBudgets ? ' Its budgets stay until you delete them.' : ''
              }`,
              success: 'Category deleted',
              action: () => deleteCategory(category.id),
            }
          }
        />
      </form>
    </Form>
  );
}
