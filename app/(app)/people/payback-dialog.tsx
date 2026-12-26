'use client';

import { useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';

import { zodResolver } from '@hookform/resolvers/zod';
import { format, parseISO } from 'date-fns';
import { ArrowLeftRight, X } from 'lucide-react';

import { createTransaction } from '@/prisma/services/transaction';

import currencies from '@/lib/currencies.json';
import { DEFAULT_CURRENCY, Money, digitsFor, parseCurrency } from '@/lib/money';
import { toastResult } from '@/lib/toast';
import { type PaybackInput, paybackSchema } from '@/lib/validations';

import { DatePicker } from '@/components/forms/date-picker';
import { PaidWithPicker } from '@/components/forms/paid-with-picker';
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
import { Form, FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

export function PaybackDialog(props: {
  person: { id: string; name: string; isLinked: boolean };
  selfId: string;
  balances: { currency: string; amount: number }[];
  accounts: { id: string; name: string; currency: string }[];
}) {
  const [open, setOpen] = useState(false);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button>
          <ArrowLeftRight aria-hidden />
          Record payback
        </Button>
      </DialogTrigger>
      <DialogContent aria-describedby={undefined} className="max-h-[calc(100dvh-2rem)] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Record payback</DialogTitle>
        </DialogHeader>
        <PaybackForm {...props} onClose={() => setOpen(false)} />
      </DialogContent>
    </Dialog>
  );
}

function PaybackForm({
  person,
  selfId,
  balances,
  accounts,
  onClose,
}: {
  person: { id: string; name: string; isLinked: boolean };
  selfId: string;
  balances: { currency: string; amount: number }[];
  accounts: { id: string; name: string; currency: string }[];
  onClose: () => void;
}) {
  const headline = balances.at(0);
  // Only a linked person can record what they paid.
  const youPaid = person.isLinked || !headline || headline.amount < 0;
  const currency = headline?.currency ?? DEFAULT_CURRENCY;
  const digits = digitsFor(currency)!;
  const initialText =
    headline && !(person.isLinked && headline.amount > 0)
      ? (Math.abs(headline.amount) / 10 ** digits).toFixed(digits)
      : '';

  const [text, setText] = useState(initialText);
  const form = useForm<PaybackInput>({
    resolver: zodResolver(paybackSchema),
    defaultValues: {
      youPaid,
      amount: parseCurrency(initialText, currency) ?? NaN,
      currency,
      transactionDate: format(new Date(), 'yyyy-MM-dd'),
      accountId: null,
      description: 'Payback',
    },
  });
  const [chosenCurrency, paidByYou] = useWatch({ control: form.control, name: ['currency', 'youPaid'] });
  const outstanding = balances.find((balance) => balance.currency === chosenCurrency);

  const submit = form.handleSubmit(async ({ youPaid, accountId, ...values }) => {
    const result = await createTransaction({
      ...values,
      type: 'SETTLEMENT',
      notes: null,
      paidById: youPaid ? selfId : person.id,
      vendorId: null,
      cardId: null,
      accountId: youPaid ? accountId : null,
      toAccountId: youPaid ? null : accountId,
      toAmount: null,
      merchantAmount: null,
      merchantCurrency: null,
      splits: [{ personId: youPaid ? person.id : selfId, amount: values.amount, description: null, categoryIds: [] }],
    });
    if (toastResult(result, { success: 'Payback recorded' })) onClose();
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
                <Select
                  value={field.value}
                  onValueChange={(next) => {
                    field.onChange(next);
                    form.setValue('amount', parseCurrency(text, next) ?? NaN, {
                      shouldValidate: form.formState.isSubmitted,
                    });
                    form.setValue('accountId', null);
                  }}
                >
                  <FormControl>
                    <SelectTrigger className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    {currencies.map(({ code }) => (
                      <SelectItem key={code} value={code}>
                        {code}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>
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
        <FormField
          control={form.control}
          name="transactionDate"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Date</FormLabel>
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
          <SubmitButton icon={ArrowLeftRight} pendingLabel="Recording…" pending={form.formState.isSubmitting}>
            Record payback
          </SubmitButton>
        </DialogFooter>
      </form>
    </Form>
  );
}
