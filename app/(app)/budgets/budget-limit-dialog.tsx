'use client';

import { useState } from 'react';
import { useForm } from 'react-hook-form';

import { zodResolver } from '@hookform/resolvers/zod';
import { Check } from 'lucide-react';

import { setBudgetLimit, updateBudget } from '@/prisma/services/budget';

import { toastResult } from '@/lib/toast';
import { type BudgetInput, budgetSchema } from '@/lib/validations';

import { AmountInput } from '@/components/forms/amount-input';
import { SubmitButton } from '@/components/forms/submit-button';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';

/** Changes the limit of the cycle containing `date`, or the budget's default limit without one. */
export function BudgetLimitDialog({
  trigger,
  title,
  description,
  ...props
}: {
  budget: { id: string; name: string; categoryId: string | null; currency: string };
  amount: number;
  date?: string;
  trigger: React.ReactNode;
  title: React.ReactNode;
  description: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        <BudgetLimitForm {...props} onClose={() => setOpen(false)} />
      </DialogContent>
    </Dialog>
  );
}

function BudgetLimitForm({
  budget,
  amount,
  date,
  onClose,
}: {
  budget: { id: string; name: string; categoryId: string | null; currency: string };
  amount: number;
  date?: string;
  onClose: () => void;
}) {
  const form = useForm<Pick<BudgetInput, 'amount'>>({
    resolver: zodResolver(budgetSchema.pick({ amount: true })),
    defaultValues: { amount },
  });

  const onSubmit = form.handleSubmit(async ({ amount }) => {
    const { id, name, categoryId } = budget;
    const result = date
      ? await setBudgetLimit(id, { date, amount })
      : await updateBudget(id, { name, categoryId, amount });
    if (toastResult(result, { success: date ? 'Limit saved' : 'Default limit saved' })) onClose();
  });

  return (
    <Form {...form}>
      <form onSubmit={onSubmit} className="grid gap-4">
        <FormField
          control={form.control}
          name="amount"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Limit</FormLabel>
              <FormControl>
                <AmountInput
                  ref={field.ref}
                  // `AmountInput` holds an empty amount as `null` and would re-render forever on `NaN`.
                  value={Number.isNaN(field.value) ? null : field.value}
                  onChange={(amount) => field.onChange(amount ?? NaN)}
                  onBlur={field.onBlur}
                  currency={budget.currency}
                  aria-label={`Limit in ${budget.currency}`}
                  className="h-9 text-base font-normal md:text-sm"
                />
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
            icon={Check}
            pendingLabel="Saving…"
            pending={form.formState.isSubmitting}
            disabled={!form.formState.isDirty}
          >
            Save
          </SubmitButton>
        </DialogFooter>
      </form>
    </Form>
  );
}
