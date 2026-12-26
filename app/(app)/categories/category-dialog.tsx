'use client';

import { useState } from 'react';
import { useForm } from 'react-hook-form';

import { zodResolver } from '@hookform/resolvers/zod';
import { Check, Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import type { z } from 'zod';

import { createCategory, deleteCategory, updateCategory } from '@/prisma/services/category';

import { toastResult } from '@/lib/toast';
import { type CategoryInput, categorySchema } from '@/lib/validations';

import { ConfirmDialog } from '@/components/features/confirm-dialog';
import { SubmitButton } from '@/components/forms/submit-button';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Input } from '@/components/ui/input';

type Category = { id: string; name: string; description: string | null };

export function CategoryDialog({ trigger, category }: { trigger: React.ReactNode; category?: Category }) {
  const [open, setOpen] = useState(false);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent aria-describedby={undefined}>
        <DialogHeader>
          <DialogTitle>{category ? 'Edit category' : 'Add category'}</DialogTitle>
        </DialogHeader>
        <CategoryForm category={category} onClose={() => setOpen(false)} />
      </DialogContent>
    </Dialog>
  );
}

function CategoryForm({ category, onClose }: { category?: Category; onClose: () => void }) {
  const form = useForm<z.input<typeof categorySchema>, unknown, CategoryInput>({
    resolver: zodResolver(categorySchema),
    defaultValues: { name: category?.name ?? '', description: category?.description ?? '' },
  });

  const onSubmit = form.handleSubmit(async (values) => {
    try {
      const result = category ? await updateCategory(category.id, values) : await createCategory(values);
      if (toastResult(result, { success: category ? 'Category saved' : 'Category added' })) onClose();
    } catch {
      toast.error('Something went wrong. Please try again.');
    }
  });

  return (
    <Form {...form}>
      <form onSubmit={onSubmit} className="grid gap-4">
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
        <DialogFooter>
          <DialogClose asChild>
            <Button type="button" variant="outline">
              Cancel
            </Button>
          </DialogClose>
          <SubmitButton
            icon={category ? Check : Plus}
            pendingLabel={category ? 'Saving…' : 'Adding…'}
            pending={form.formState.isSubmitting}
            disabled={!!category && !form.formState.isDirty}
          >
            {category ? 'Save' : 'Add category'}
          </SubmitButton>
        </DialogFooter>
      </form>
    </Form>
  );
}

export function DeleteCategoryButton({ category }: { category: { id: string; name: string; hasBudgets: boolean } }) {
  return (
    <ConfirmDialog
      trigger={
        <Button variant="ghost" size="icon-sm" className="text-destructive" aria-label={`Delete ${category.name}`}>
          <Trash2 aria-hidden />
        </Button>
      }
      title={`Delete ${category.name}?`}
      description={`It disappears from this list and from pickers. Past transactions still show it.${
        category.hasBudgets ? ' Its budgets stay until you delete them.' : ''
      }`}
      successMessage="Category deleted"
      onConfirm={async () => {
        try {
          return await deleteCategory(category.id);
        } catch {
          return { error: 'Something went wrong. Please try again.' };
        }
      }}
    />
  );
}
