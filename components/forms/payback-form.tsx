'use client';

import { useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';

import { zodResolver } from '@hookform/resolvers/zod';
import { format, parseISO } from 'date-fns';
import { ArrowLeftRight, Check, X } from 'lucide-react';

import type { ViewerTransaction } from '@/prisma/data/transaction';
import { createTransaction, updateTransaction } from '@/prisma/services/transaction';

import currencies from '@/lib/currencies.json';
import { DEFAULT_CURRENCY, Money, parseCurrency } from '@/lib/money';
import { toastResult } from '@/lib/toast';
import { type PaybackInput, paybackSchema } from '@/lib/validations';

import { CurrencySelect } from '@/components/forms/currency-select';
import { DatePicker } from '@/components/forms/date-picker';
import { PaidWithPicker } from '@/components/forms/paid-with-picker';
import { SubmitButton } from '@/components/forms/submit-button';
import { Button } from '@/components/ui/button';
import { DialogClose, DialogFooter } from '@/components/ui/dialog';
import { Form, FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

export function PaybackForm({
  person,
  selfId,
  balances,
  accounts,
  onClose,
  transaction,
  duplicate = false,
}: {
  person: { id: string; name: string; isLinked: boolean };
  selfId: string;
  balances?: { currency: string; amount: number }[];
  accounts: { id: string; name: string; currency: string }[];
  onClose: () => void;
  transaction?: ViewerTransaction;
  duplicate?: boolean;
}) {
  const edited = duplicate ? undefined : transaction;
  const headline = balances?.at(0);
  // Only a linked person can record what they paid.
  const youPaid = transaction ? transaction.paidById === selfId : person.isLinked || !headline || headline.amount < 0;
  const currency = transaction?.currency ?? headline?.currency ?? DEFAULT_CURRENCY;
  const { digits } = currencies.find(({ code }) => code === currency)!;
  const prefill =
    transaction?.amount ??
    (headline && !(person.isLinked && headline.amount > 0) ? Math.abs(headline.amount) : undefined);
  const initialText = prefill === undefined ? '' : (prefill / 10 ** digits).toFixed(digits);
  const savedAccountId = (youPaid ? transaction?.accountId : transaction?.toAccountId) ?? null;
  // A new payback can't use an account that was deleted since.
  const usable =
    !duplicate || accounts.some((account) => account.id === savedAccountId && account.currency === currency);

  const [text, setText] = useState(initialText);
  const form = useForm<PaybackInput>({
    resolver: zodResolver(paybackSchema),
    defaultValues: {
      youPaid,
      amount: parseCurrency(initialText, currency) ?? NaN,
      currency,
      transactionDate: edited ? edited.transactionDate.toISOString().slice(0, 10) : format(new Date(), 'yyyy-MM-dd'),
      accountId: usable ? savedAccountId : null,
      description: transaction?.description ?? 'Payback',
    },
  });
  const [chosenCurrency, paidByYou] = useWatch({ control: form.control, name: ['currency', 'youPaid'] });
  const outstanding = balances?.find((balance) => balance.currency === chosenCurrency);

  const submit = form.handleSubmit(async ({ youPaid, accountId, ...values }) => {
    const personId = youPaid ? person.id : selfId;
    // An edit keeps the split, unless the payback now goes the other way.
    const split = edited?.splits.find((split) => split.personId === personId);
    const input = {
      ...values,
      type: 'SETTLEMENT' as const,
      notes: transaction?.notes ?? null,
      paidById: youPaid ? selfId : person.id,
      vendorId: null,
      cardId: null,
      accountId: youPaid ? accountId : null,
      toAccountId: youPaid ? null : accountId,
      toAmount: null,
      merchantAmount: null,
      merchantCurrency: null,
      splits: [
        {
          id: split?.id,
          personId,
          amount: values.amount,
          description: split?.description ?? null,
          categoryIds: split?.categories.map(({ id }) => id) ?? [],
        },
      ],
    };
    const result = await (edited ? updateTransaction(edited.id, input) : createTransaction(input));
    if (toastResult(result, { success: edited ? 'Payback saved' : 'Payback recorded' })) onClose();
  });

  return (
    <Form {...form}>
      <form onSubmit={submit} className="grid gap-4">
        <FormField
          control={form.control}
          name="youPaid"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Who paid</FormLabel>
              <Select value={String(field.value)} onValueChange={(next) => field.onChange(next === 'true')}>
                <FormControl>
                  <SelectTrigger className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                </FormControl>
                <SelectContent>
                  <SelectItem value="true">{`You paid ${person.name}`}</SelectItem>
                  <SelectItem value="false" disabled={person.isLinked}>{`${person.name} paid you`}</SelectItem>
                </SelectContent>
              </Select>
              {person.isLinked && (
                <FormDescription>{`${person.name} records their own payments, because you're linked.`}</FormDescription>
              )}
              <FormMessage />
            </FormItem>
          )}
        />
        <div className="grid grid-cols-[1fr_7rem] items-start gap-2">
          <FormField
            control={form.control}
            name="amount"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Amount</FormLabel>
                <FormControl>
                  <Input
                    ref={field.ref}
                    inputMode="decimal"
                    value={text}
                    onBlur={field.onBlur}
                    onChange={(event) => {
                      setText(event.target.value);
                      field.onChange(parseCurrency(event.target.value, chosenCurrency) ?? NaN);
                    }}
                  />
                </FormControl>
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
                  <CurrencySelect
                    value={field.value}
                    onChange={(next) => {
                      field.onChange(next);
                      form.setValue('amount', parseCurrency(text, next) ?? NaN, {
                        shouldValidate: form.formState.isSubmitted,
                      });
                      form.setValue('accountId', null);
                    }}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>
        {balances && (
          <p className="text-muted-foreground -mt-2 text-sm">
            {outstanding ? (
              <>
                {outstanding.amount > 0 ? `${person.name} owes you ` : `You owe ${person.name} `}
                <Money amount={Math.abs(outstanding.amount)} currency={outstanding.currency} />
              </>
            ) : (
              `Nothing open in ${chosenCurrency}`
            )}
          </p>
        )}
        <FormField
          control={form.control}
          name="transactionDate"
          render={({ field }) => (
            <FormItem>
              <FormLabel className="cursor-pointer">Date</FormLabel>
              <FormControl>
                <DatePicker
                  value={parseISO(field.value)}
                  onChange={(date) => date && field.onChange(format(date, 'yyyy-MM-dd'))}
                />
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
              <FormLabel>Description</FormLabel>
              <FormControl>
                <Input placeholder="Venmo" {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="accountId"
          render={({ field }) => (
            <FormItem>
              <FormLabel>{paidByYou ? 'Paid from' : 'Received into'}</FormLabel>
              <FormControl>
                <PaidWithPicker
                  cards={[]}
                  accounts={accounts.filter((account) => account.currency === chosenCurrency)}
                  value={{ cardId: null, accountId: field.value }}
                  onChange={(next) => field.onChange(next.accountId)}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <DialogFooter>
          <DialogClose asChild>
            <Button type="button" variant="outline">
              <X aria-hidden />
              Cancel
            </Button>
          </DialogClose>
          <SubmitButton
            icon={edited ? Check : ArrowLeftRight}
            pendingLabel={edited ? 'Saving…' : 'Recording…'}
            pending={form.formState.isSubmitting}
          >
            {edited ? 'Save' : 'Record payback'}
          </SubmitButton>
        </DialogFooter>
      </form>
    </Form>
  );
}
