'use client';

import Link from 'next/link';
import { useForm } from 'react-hook-form';

import { Check } from 'lucide-react';

import { setSettlementAccount, setSplitCategories } from '@/prisma/services/transaction';

import { toastResult } from '@/lib/toast';

import { MultiSelect } from '@/components/forms/multi-select';
import { SubmitButton } from '@/components/forms/submit-button';
import { Form, FormControl, FormDescription, FormField, FormItem, FormLabel } from '@/components/ui/form';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

function SaveButton({ pending }: { pending: boolean }) {
  return (
    <SubmitButton icon={Check} pendingLabel="Saving…" pending={pending} size="sm" className="justify-self-start">
      Save
    </SubmitButton>
  );
}

/** The categories you put on your part of a transaction someone else recorded. */
export function SplitCategoriesForm({
  splitId,
  selected,
  categories,
}: {
  splitId: string;
  selected: { id: string; name: string }[];
  categories: { id: string; name: string }[];
}) {
  const form = useForm({ defaultValues: { categoryIds: selected.map(({ id }) => id) } });
  const { isDirty, isSubmitting } = form.formState;
  // A category deleted since is not among the choices, but can be kept.
  const options = [...categories, ...selected.filter(({ id }) => !categories.some((category) => category.id === id))];

  const submit = form.handleSubmit(async (values) => {
    const result = await setSplitCategories(splitId, values.categoryIds);
    if (toastResult(result, { success: 'Categories saved' })) form.reset(values);
  });

  return (
    <Form {...form}>
      <form onSubmit={submit} className="grid gap-2" noValidate>
        <FormField
          control={form.control}
          name="categoryIds"
          render={({ field }) => (
            <FormItem>
              <FormControl>
                <MultiSelect
                  addLabel="Category"
                  searchPlaceholder="Search categories…"
                  emptyText="No categories found."
                  options={options.map(({ id, name }) => ({ value: id, label: name }))}
                  value={field.value}
                  onChange={field.onChange}
                  disabled={isSubmitting}
                />
              </FormControl>
              <FormDescription>Only you can see your categories.</FormDescription>
            </FormItem>
          )}
        />
        {isDirty && <SaveButton pending={isSubmitting} />}
      </form>
    </Form>
  );
}

/** The account a payback you received went into. */
export function SettlementAccountForm({
  transactionId,
  currency,
  selected,
  accounts,
}: {
  transactionId: string;
  currency: string;
  selected: { id: string; name: string } | null;
  accounts: { id: string; name: string; currency: string }[];
}) {
  const form = useForm({ defaultValues: { accountId: selected?.id ?? 'none' } });
  const { isDirty, isSubmitting } = form.formState;
  const options = accounts.filter((account) => account.currency === currency);
  // An account deleted since is not among the choices, but stays chosen.
  const choices =
    selected && !options.some(({ id }) => id === selected.id) ? [...options, { ...selected, currency }] : options;

  const submit = form.handleSubmit(async (values) => {
    const result = await setSettlementAccount(transactionId, values.accountId === 'none' ? null : values.accountId);
    if (toastResult(result, { success: 'Account saved' })) form.reset(values);
  });

  if (!choices.length)
    return (
      <p className="text-muted-foreground text-sm">
        You have no {currency} account to put this in.{' '}
        <Link href="/accounts" className="text-foreground underline">
          Add an account
        </Link>
      </p>
    );

  return (
    <Form {...form}>
      <form onSubmit={submit} className="grid gap-2" noValidate>
        <FormField
          control={form.control}
          name="accountId"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Received into</FormLabel>
              <Select value={field.value} onValueChange={field.onChange} disabled={isSubmitting}>
                <FormControl>
                  <SelectTrigger className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                </FormControl>
                <SelectContent>
                  <SelectItem value="none">No account</SelectItem>
                  {choices.map(({ id, name }) => (
                    <SelectItem key={id} value={id}>
                      {name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <FormDescription>Adds the money to this account&apos;s balance. Only you can see this.</FormDescription>
            </FormItem>
          )}
        />
        {isDirty && <SaveButton pending={isSubmitting} />}
      </form>
    </Form>
  );
}
