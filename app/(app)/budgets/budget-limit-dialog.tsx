'use client';

import { useForm } from 'react-hook-form';

import { zodResolver } from '@hookform/resolvers/zod';

import { setBudgetLimit, updateBudget } from '@/prisma/services/budget';

import { toastResult } from '@/lib/toast';
import { type BudgetInput, budgetSchema } from '@/lib/validations';

import { AmountInput } from '@/components/forms/amount-input';
import { FormDialog, FormDialogFooter } from '@/components/forms/form-dialog';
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
  return (
    <FormDialog trigger={trigger} title={title} description={description}>
      {(close) => <BudgetLimitForm {...props} onClose={close} />}
    </FormDialog>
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
      <form onSubmit={onSubmit} noValidate className="grid gap-4">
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
        <FormDialogFooter onClose={onClose} disabled={!form.formState.isDirty} />
      </form>
    </Form>
  );
}
