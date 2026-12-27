'use client';

import { useRef, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';

import { zodResolver } from '@hookform/resolvers/zod';
import { Check, EllipsisVertical, Pencil, Plus, Trash2 } from 'lucide-react';

import type { listBudgets } from '@/prisma/data/budget';
import { createBudget, deleteBudget, updateBudget } from '@/prisma/services/budget';

import currencies from '@/lib/currencies.json';
import { DEFAULT_CURRENCY } from '@/lib/money';
import { toastResult } from '@/lib/toast';
import { type BudgetInput, budgetSchema } from '@/lib/validations';

import { ConfirmDialog } from '@/components/features/confirm-dialog';
import { AmountInput } from '@/components/forms/amount-input';
import { CurrencySelect } from '@/components/forms/currency-select';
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
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Form, FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

type Budget = Pick<
  Awaited<ReturnType<typeof listBudgets>>[number],
  'id' | 'name' | 'period' | 'currency' | 'amount' | 'category'
>;
type Category = { id: string; name: string };

export function NewBudgetButton({ categories }: { categories: Category[] }) {
  const [open, setOpen] = useState(false);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button>
          <Plus />
          New budget
        </Button>
      </DialogTrigger>
      <DialogContent aria-describedby={undefined}>
        <DialogHeader>
          <DialogTitle>New budget</DialogTitle>
        </DialogHeader>
        <BudgetForm categories={categories} onClose={() => setOpen(false)} />
      </DialogContent>
    </Dialog>
  );
}

export function BudgetMenu({ budget, categories }: { budget: Budget; categories: Category[] }) {
  const [open, setOpen] = useState<'edit' | 'delete' | null>(null);
  const trigger = useRef<HTMLButtonElement>(null);

  // The dialogs have no trigger of their own, so focus has to be sent back by hand.
  const focusTrigger = (event: Event) => {
    event.preventDefault();
    trigger.current?.focus();
  };

  return (
    <>
      <DropdownMenu modal={false}>
        <DropdownMenuTrigger asChild>
          <Button
            ref={trigger}
            variant="ghost"
            size="icon-sm"
            className="relative z-10"
            aria-label={`Actions for ${budget.name}`}
          >
            <EllipsisVertical />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem onSelect={() => setOpen('edit')}>
            <Pencil />
            Edit
          </DropdownMenuItem>
          <DropdownMenuItem variant="destructive" onSelect={() => setOpen('delete')}>
            <Trash2 />
            Delete
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <Dialog open={open === 'edit'} onOpenChange={() => setOpen(null)}>
        <DialogContent aria-describedby={undefined} onCloseAutoFocus={focusTrigger}>
          <DialogHeader>
            <DialogTitle>Edit budget</DialogTitle>
          </DialogHeader>
          <BudgetForm budget={budget} categories={categories} onClose={() => setOpen(null)} />
        </DialogContent>
      </Dialog>
      <ConfirmDialog
        open={open === 'delete'}
        onOpenChange={() => setOpen(null)}
        onCloseAutoFocus={focusTrigger}
        title={`Delete ${budget.name}?`}
        description="The budget and its history disappear. Your transactions stay."
        successMessage="Budget deleted"
        onConfirm={() => deleteBudget(budget.id)}
      />
    </>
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
    if (toastResult(result, { success: budget ? 'Budget saved' : 'Budget created' })) onClose();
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
        <DialogFooter>
          <DialogClose asChild>
            <Button type="button" variant="outline">
              Cancel
            </Button>
          </DialogClose>
          <SubmitButton
            icon={budget ? Check : Plus}
            pendingLabel={budget ? 'Saving…' : 'Creating…'}
            pending={form.formState.isSubmitting}
            disabled={!!budget && !form.formState.isDirty}
          >
            {budget ? 'Save' : 'Create budget'}
          </SubmitButton>
        </DialogFooter>
      </form>
    </Form>
  );
}
