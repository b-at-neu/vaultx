'use client';

import { useForm, useWatch } from 'react-hook-form';

import { zodResolver } from '@hookform/resolvers/zod';
import { Plus } from 'lucide-react';

import type { listBudgets } from '@/prisma/data/budget';
import { createBudget, deleteBudget, updateBudget } from '@/prisma/services/budget';

import currencies from '@/lib/currencies.json';
import { DEFAULT_CURRENCY } from '@/lib/money';
import { toastResult } from '@/lib/toast';
import { type BudgetInput, budgetSchema } from '@/lib/validations';

import { AmountInput } from '@/components/forms/amount-input';
import { CurrencySelect } from '@/components/forms/currency-select';
import { FormDialog, FormDialogFooter } from '@/components/forms/form-dialog';
import { Form, FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

type Budget = Pick<
  Awaited<ReturnType<typeof listBudgets>>[number],
  'id' | 'name' | 'period' | 'currency' | 'amount' | 'category'
>;
type Category = { id: string; name: string };

export function BudgetDialog({
  trigger,
  budget,
  categories,
}: {
  trigger: React.ReactNode;
  budget?: Budget;
  categories: Category[];
}) {
  return (
    <FormDialog trigger={trigger} title={budget ? 'Edit budget' : 'Add budget'}>
      {(close) => <BudgetForm budget={budget} categories={categories} onClose={close} />}
    </FormDialog>
  );
}

function BudgetForm({ budget, categories, onClose }: { budget?: Budget; categories: Category[]; onClose: () => void }) {
  const form = useForm<Omit<BudgetInput, 'date'>>({
    resolver: zodResolver(budgetSchema.omit({ date: true })),
    defaultValues: {
      name: budget?.name ?? '',
      categoryId: budget?.category?.id ?? null,
      // Budgets are never daily, though the database type allows it.
      period: (budget?.period as BudgetInput['period'] | undefined) ?? 'MONTH',
      currency: budget?.currency ?? DEFAULT_CURRENCY,
      amount: budget?.amount ?? NaN,
    },
  });
  const [period, currency] = useWatch({ control: form.control, name: ['period', 'currency'] });
  const unit = period.toLowerCase();

  // A deleted category isn't listed, but the budget can keep it.
  const options =
    budget?.category && !categories.some(({ id }) => id === budget.category?.id)
      ? [...categories, budget.category]
      : categories;

  // Keeps the number as typed, so 80.00 USD becomes 80 JPY.
  const changeCurrency = (next: string) => {
    const digitsOf = (code: string) => currencies.find((other) => other.code === code)!.digits;

    form.setValue('amount', Math.round(form.getValues('amount') * 10 ** (digitsOf(next) - digitsOf(currency))));
    form.setValue('currency', next, { shouldValidate: form.formState.isSubmitted });
  };

  const onSubmit = form.handleSubmit(async (values) => {
    const { name, categoryId, amount } = values;
    const result = budget ? await updateBudget(budget.id, { name, categoryId, amount }) : await createBudget(values);
    if (toastResult(result, { success: budget ? 'Budget saved' : 'Budget added' })) onClose();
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
          name="categoryId"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Category</FormLabel>
              <Select value={field.value ?? 'all'} onValueChange={(id) => field.onChange(id === 'all' ? null : id)}>
                <FormControl>
                  <SelectTrigger className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                </FormControl>
                <SelectContent>
                  <SelectItem value="all">All spending</SelectItem>
                  {options.map(({ id, name }) => (
                    <SelectItem key={id} value={id}>
                      {name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <FormMessage />
            </FormItem>
          )}
        />
        <div className="grid grid-cols-2 gap-4">
          <FormField
            control={form.control}
            name="period"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Period</FormLabel>
                <Select value={field.value} onValueChange={field.onChange} disabled={!!budget}>
                  <FormControl>
                    <SelectTrigger className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    {budgetSchema.shape.period.options.map((option) => (
                      <SelectItem key={option} value={option}>
                        {{ WEEK: 'Weekly', MONTH: 'Monthly', YEAR: 'Yearly' }[option]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="currency"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Currency</FormLabel>
                <FormControl>
                  <CurrencySelect value={field.value} onChange={changeCurrency} disabled={!!budget} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>
        {budget && (
          <p className="text-muted-foreground text-sm">
            Period and currency can&apos;t be changed. Create another budget instead.
          </p>
        )}
        <FormField
          control={form.control}
          name="amount"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Default limit</FormLabel>
              <FormControl>
                <AmountInput
                  ref={field.ref}
                  // `AmountInput` holds an empty amount as `null` and would re-render forever on `NaN`.
                  value={Number.isNaN(field.value) ? null : field.value}
                  onChange={(amount) => field.onChange(amount ?? NaN)}
                  onBlur={field.onBlur}
                  currency={currency}
                  aria-label={`Default limit in ${currency}`}
                  className="h-9 text-base font-normal md:text-sm"
                />
              </FormControl>
              <FormDescription>
                {budget
                  ? `Applies to future ${unit}s that have no limit of their own. This ${unit} keeps its limit.`
                  : "Used for every cycle. You can change single cycles in the budget's history."}
              </FormDescription>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormDialogFooter
          onClose={onClose}
          submit={budget ? undefined : { icon: Plus, label: 'Add budget', pendingLabel: 'Adding…' }}
          disabled={!!budget && !form.formState.isDirty}
          onDelete={
            budget && {
              title: `Delete ${budget.name}?`,
              description: 'The budget and its history disappear. Your transactions stay.',
              success: 'Budget deleted',
              action: () => deleteBudget(budget.id),
            }
          }
        />
      </form>
    </Form>
  );
}
