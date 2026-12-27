'use client';

import Link from 'next/link';
import { type ReactNode, useState } from 'react';
import { type Path, type PathValue, useForm, useWatch } from 'react-hook-form';

import { zodResolver } from '@hookform/resolvers/zod';
import { format, parseISO } from 'date-fns';
import { ArrowLeft, Check, Coins, Plus, Repeat, Settings2, Tags, Users, X } from 'lucide-react';

import type { TransactionOptions, ViewerTransaction } from '@/prisma/data/transaction';
import { createRecurringPayment } from '@/prisma/services/recurring-payment';
import { createTransaction, updateTransaction } from '@/prisma/services/transaction';

import currencies from '@/lib/currencies.json';
import { DEFAULT_CURRENCY, Money, isSplitEvenly, splitEvenly } from '@/lib/money';
import { toastResult } from '@/lib/toast';
import { cn } from '@/lib/utils';
import {
  type RecurringPaymentInput,
  type TransactionFormInput,
  type TransactionInput,
  recurringPaymentSchema,
  transactionFormSchema,
} from '@/lib/validations';
import { matchVendor } from '@/lib/vendor-match';

import { repeatLabel } from '@/components/features/transaction-fields';
import { AmountInput } from '@/components/forms/amount-input';
import { CurrencySelect } from '@/components/forms/currency-select';
import { DatePicker } from '@/components/forms/date-picker';
import { MultiSelect } from '@/components/forms/multi-select';
import { PaidWithPicker } from '@/components/forms/paid-with-picker';
import { SplitEditor } from '@/components/forms/split-editor';
import { SubmitButton } from '@/components/forms/submit-button';
import { ToggleGroup } from '@/components/forms/toggle-group';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import { Button } from '@/components/ui/button';
import { DialogClose, DialogFooter } from '@/components/ui/dialog';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';

const typeLabels = {
  EXPENSE: 'Expense',
  INCOME: 'Income',
  TRANSFER: 'Transfer',
  REFUND: 'Refund',
  ADJUSTMENT: 'Adjustment',
};

const smallAmount = 'h-9 text-base font-normal md:text-sm';

const monthly = { interval: 1, unit: 'MONTH', endDate: null } as const;

const digitsOf = (currency: string) => currencies.find(({ code }) => code === currency)!.digits;

/** Transfers and adjustments move money between your own cards and accounts, with no payer or splits. */
const isMove = (type: TransactionInput['type']) => type === 'TRANSFER' || type === 'ADJUSTMENT';

export function TransactionForm({
  options,
  onClose,
  repeating = false,
  start,
  transaction: saved,
  duplicate = false,
}: {
  options: TransactionOptions;
  onClose: () => void;
  repeating?: boolean;
  start?: Partial<TransactionInput> & { balance?: number };
  transaction?: ViewerTransaction;
  duplicate?: boolean;
}) {
  const edited = duplicate ? undefined : saved;
  // A second schedule can't be added to a transaction that already repeats.
  const schedule = edited?.recurringPayment;

  // With a `balance`, the amount field holds the correct balance and the adjustment is the difference.
  const { balance, ...initial } = start ?? {};
  const { selfId, people, cards, accounts, categories, vendors } = options;
  const creditCards = cards.filter((card) => card.type === 'CREDIT');

  // The optional extras are on a second page, so that neither page needs to scroll.
  const [more, setMore] = useState(repeating);
  const [section, setSection] = useState(repeating ? 'repeats' : '');
  const [vendorPicked, setVendorPicked] = useState(!!saved);
  // Takes money off the balance, or with a correct balance, means it is overdrawn.
  const [lower, setLower] = useState((balance ?? (saved?.type === 'ADJUSTMENT' ? saved.amount : 0)) < 0);
  const difference = (entered: number) => (lower ? -entered : entered) - balance!;

  const destinationCurrency = ({ toAccountId, cardId }: TransactionInput) =>
    [...accounts, ...creditCards].find(({ id }) => id === (toAccountId ?? cardId))?.currency;
  const converts = (transaction: TransactionInput) =>
    transaction.type === 'TRANSFER' && ![undefined, transaction.currency].includes(destinationCurrency(transaction));

  // What the form starts with: a saved transaction, or a blank expense.
  const own = { personId: selfId, amount: NaN, description: null, categoryIds: [] };
  const defaults: TransactionInput = saved
    ? {
        type: saved.type,
        description: saved.description,
        amount: saved.type === 'ADJUSTMENT' ? Math.abs(saved.amount) : saved.amount,
        currency: saved.currency,
        transactionDate: duplicate
          ? format(new Date(), 'yyyy-MM-dd')
          : saved.transactionDate.toISOString().slice(0, 10),
        notes: saved.notes,
        paidById: saved.paidById,
        vendorId: saved.vendorId,
        cardId: saved.cardId,
        accountId: saved.accountId,
        toAccountId: saved.toAccountId,
        toAmount: saved.toAmount,
        merchantAmount: saved.merchantAmount,
        merchantCurrency: saved.merchantCurrency,
        splits: saved.splits.length
          ? saved.splits.map(({ id, personId, amount, description, categories }) => ({
              id,
              personId,
              amount,
              description,
              categoryIds: categories.map(({ id }) => id),
            }))
          : [{ ...own, amount: Math.abs(saved.amount) }],
      }
    : {
        type: 'EXPENSE',
        description: '',
        amount: NaN,
        currency: DEFAULT_CURRENCY,
        transactionDate: format(new Date(), 'yyyy-MM-dd'),
        notes: null,
        paidById: selfId,
        vendorId: null,
        cardId: null,
        accountId: null,
        toAccountId: null,
        toAmount: null,
        merchantAmount: null,
        merchantCurrency: null,
        splits: [own],
        ...initial,
      };
  let chosen = !!saved || !!start;

  // A duplicate is a new transaction, so it can't use anything that was deleted since.
  if (saved && duplicate) {
    const { type, amount, currency } = defaults;
    if (!vendors.some(({ id }) => id === defaults.vendorId)) defaults.vendorId = null;

    const card = cards.find(({ id }) => id === defaults.cardId);
    const account = accounts.find(({ id }) => id === defaults.accountId);
    const cardChanged =
      !!defaults.cardId &&
      (!card ||
        (type !== 'TRANSFER' && card.currency !== currency) ||
        (!isMove(type) && card.accountId !== saved.accountId));
    const accountChanged = !!defaults.accountId && account?.currency !== currency;

    if (isMove(type)) {
      if (cardChanged) Object.assign(defaults, { cardId: null, toAmount: null });
      if (accountChanged) defaults.accountId = null;
      if (defaults.toAccountId && !accounts.some(({ id }) => id === defaults.toAccountId))
        Object.assign(defaults, { toAccountId: null, toAmount: null });
    } else if (cardChanged || accountChanged) {
      Object.assign(defaults, { cardId: null, accountId: null });
      chosen = false;
    }

    if (defaults.paidById !== selfId && !people.some(({ id }) => id === defaults.paidById)) {
      Object.assign(defaults, { paidById: selfId, cardId: null, accountId: null });
      chosen = false;
    }

    const copies = defaults.splits.map(({ personId, amount, description, categoryIds }) => ({
      personId,
      amount,
      description,
      categoryIds: categoryIds.filter((id) => categories.some((category) => category.id === id)),
    }));
    const kept = copies.filter(({ personId }) => personId === selfId || people.some(({ id }) => id === personId));
    if (kept.length === copies.length) defaults.splits = copies;
    else if (!kept.length) defaults.splits = [{ ...own, amount }];
    else defaults.splits = isSplitEvenly(copies, amount) || kept.length === 1 ? splitEvenly(kept, amount) : kept;
  }

  const resolve = zodResolver(transactionFormSchema);
  const form = useForm<TransactionFormInput>({
    // Hidden fields keep their values while you switch types, so blank them before they are validated.
    resolver: (values, context, resolverOptions) => {
      const { transaction, repeats } = values;
      const { type } = transaction;

      return resolve(
        {
          ...values,
          repeats: type === 'ADJUSTMENT' ? null : repeats,
          transaction: {
            ...transaction,
            ...(balance !== undefined && { amount: difference(transaction.amount) }),
            ...(isMove(type) && { splits: [] }),
            ...(type !== 'EXPENSE' && type !== 'REFUND' && { merchantAmount: null, merchantCurrency: null }),
            toAmount: converts(transaction) ? (transaction.toAmount ?? NaN) : null,
          },
        },
        context,
        resolverOptions,
      );
    },
    defaultValues: { transaction: defaults, paidWithChosen: chosen, repeats: repeating ? monthly : null },
  });
  const [transaction, paidWithChosen, repeats] = useWatch({
    control: form.control,
    name: ['transaction', 'paidWithChosen', 'repeats'],
  });
  const { type, amount, currency, paidById, cardId, accountId, toAccountId, merchantCurrency, splits } = transaction;

  const move = isMove(type);
  const purchase = type === 'EXPENSE' || type === 'REFUND';
  const youPaid = paidById === selfId;
  const ownSplit = splits.find(({ personId }) => personId === selfId);
  const vendor = vendors.find(({ id }) => id === transaction.vendorId);
  const splitErrors = form.formState.errors.transaction?.splits;
  const splitError =
    splitErrors?.message ??
    splitErrors?.root?.message ??
    splitErrors?.find?.((split) => split?.amount)?.amount?.message;

  const set = <TName extends Path<TransactionFormInput>>(name: TName, value: PathValue<TransactionFormInput, TName>) =>
    form.setValue(name, value, { shouldValidate: form.formState.isSubmitted });

  const changeAmount = (next: number) => {
    set('transaction.amount', next);
    if (isSplitEvenly(splits, amount)) set('transaction.splits', splitEvenly(splits, next));
  };

  // Keeps the number as typed, so 80.00 USD becomes 80 JPY.
  const changeCurrency = (next: string) => {
    if (next === currency) return;
    const rescale = (value: number) => Math.round(value * 10 ** (digitsOf(next) - digitsOf(currency)));
    const total = rescale(amount);

    set('transaction.currency', next);
    set('transaction.amount', total);
    set(
      'transaction.splits',
      isSplitEvenly(splits, amount)
        ? splitEvenly(splits, total)
        : splits.map((split) => ({ ...split, amount: rescale(split.amount) })),
    );
  };

  const changeType = (next: TransactionInput['type']) => {
    if (next !== type && (move || isMove(next))) {
      set('transaction.cardId', null);
      set('transaction.accountId', null);
      set('transaction.toAccountId', null);
      set('transaction.toAmount', null);
      set('paidWithChosen', isMove(next) || !youPaid);
    }
    set('transaction.type', next);
  };

  const changeSource = (next: { cardId: string | null; accountId: string | null }) => {
    set('transaction.cardId', next.cardId);
    set('transaction.accountId', next.accountId);
    set('paidWithChosen', true);

    const source = cards.find(({ id }) => id === next.cardId) ?? accounts.find(({ id }) => id === next.accountId);
    if (source) changeCurrency(source.currency);
  };

  const changeFrom = (id: string) => {
    const from = accounts.find((account) => account.id === id)!.currency;
    set('transaction.accountId', id);
    if (id === toAccountId) set('transaction.toAccountId', null);
    changeCurrency(from);

    // Paying a card keeps the amount that reaches it, whichever currency it is paid from.
    const card = creditCards.find((card) => card.id === cardId);
    if (!card) return;
    if (currency === card.currency && from !== card.currency) {
      set('transaction.toAmount', amount);
      changeAmount(NaN);
    } else if (currency !== card.currency && from === card.currency) {
      if (transaction.toAmount) changeAmount(transaction.toAmount);
      set('transaction.toAmount', null);
    }
  };

  const changeDestination = (id: string) => {
    const card = creditCards.find((card) => card.id === id);
    const next = card ?? accounts.find((account) => account.id === id)!;
    if (next.currency !== destinationCurrency(transaction)) set('transaction.toAmount', null);
    set('transaction.cardId', card ? id : null);
    set('transaction.toAccountId', card ? null : id);
  };

  const changeAdjusted = (id: string) => {
    const card = creditCards.find((card) => card.id === id);
    set('transaction.cardId', card ? id : null);
    set('transaction.accountId', card ? null : id);
    changeCurrency((card ?? accounts.find((account) => account.id === id)!).currency);
  };

  const changePayer = (id: string) => {
    set('transaction.paidById', id);
    set('transaction.cardId', null);
    set('transaction.accountId', null);
    set('paidWithChosen', id !== selfId);
  };

  const createSchedule = async (transactionId: string, input: RecurringPaymentInput): Promise<void> => {
    const result = await createRecurringPayment(transactionId, input);
    toastResult(result, { success: 'Repeating payment created', onRetry: () => createSchedule(transactionId, input) });
  };

  const submit = form.handleSubmit(
    async ({ transaction, repeats }) => {
      const input = {
        ...transaction,
        // A correct balance has already become a signed difference.
        amount:
          transaction.type === 'ADJUSTMENT' && lower && balance === undefined
            ? -transaction.amount
            : transaction.amount,
      };
      const result = await (edited ? updateTransaction(edited.id, input) : createTransaction(input));
      if (!toastResult(result, { success: 'Transaction saved' })) return;

      // Closed first, so a failed schedule can't lead to saving the transaction twice.
      onClose();
      if (repeats) await createSchedule(result.id, repeats);
    },
    // Shows the page that has the error, preferring the first one.
    (errors) => {
      const { splits, merchantAmount, merchantCurrency, ...details } = errors.transaction ?? {};
      const failed = splits ? 'split' : merchantAmount || merchantCurrency ? 'foreign' : errors.repeats && 'repeats';

      setMore(!!failed && !Object.keys(details).length && !errors.paidWithChosen);
      if (failed) setSection(failed);
    },
  );

  const sectionTrigger = (icon: ReactNode, title: string, summary?: string) => (
    <AccordionTrigger>
      {icon}
      {title}
      <span className="text-muted-foreground ml-auto font-normal">{summary}</span>
    </AccordionTrigger>
  );

  const currencyField = (
    <FormField
      control={form.control}
      name="transaction.currency"
      render={({ field }) => (
        <FormItem>
          <FormLabel>Currency</FormLabel>
          <FormControl>
            <CurrencySelect value={field.value} onChange={changeCurrency} />
          </FormControl>
          <FormMessage />
        </FormItem>
      )}
    />
  );

  const directionField = (
    <div className={cn('grid gap-2', balance === undefined ? 'sm:col-span-2' : 'col-span-full')}>
      <Label>Direction</Label>
      <ToggleGroup
        label="Direction"
        className="grid grid-cols-2 gap-2"
        options={(['raise', 'lower'] as const).map((value) => ({
          value,
          label:
            balance !== undefined
              ? value === 'lower'
                ? 'Overdrawn'
                : 'Money in it'
              : cardId
                ? `${value === 'lower' ? 'Raise' : 'Lower'} what you owe`
                : `${value === 'lower' ? 'Lower' : 'Raise'} the balance`,
        }))}
        value={lower ? 'lower' : 'raise'}
        onChange={(value) => setLower(value === 'lower')}
      />
    </div>
  );

  return (
    <Form {...form}>
      {/* One grid for every field, so the columns line up row by row. */}
      <form onSubmit={submit} noValidate className="grid min-w-0 grid-cols-1 items-start gap-4 sm:grid-cols-3">
        {!more && (
          <>
            {!start && (
              <ToggleGroup
                label="Type"
                className="col-span-full grid grid-cols-3 gap-2 sm:grid-cols-5"
                options={(['EXPENSE', 'INCOME', 'TRANSFER', 'REFUND', 'ADJUSTMENT'] as const).map((value) => ({
                  value,
                  label: typeLabels[value],
                }))}
                value={type}
                onChange={changeType}
              />
            )}

            <FormField
              control={form.control}
              name="transaction.amount"
              render={({ field }) => (
                <FormItem className="col-span-full">
                  {balance !== undefined && <FormLabel>Correct balance</FormLabel>}
                  <FormControl>
                    <AmountInput
                      ref={field.ref}
                      autoFocus
                      value={Number.isNaN(field.value) ? null : field.value}
                      onChange={(next) => changeAmount(next ?? NaN)}
                      onBlur={field.onBlur}
                      currency={currency}
                      className="py-4"
                      {...(balance !== undefined && { 'aria-label': `Correct balance in ${currency}` })}
                    />
                  </FormControl>
                  {balance !== undefined && (
                    <p className="text-muted-foreground text-sm">
                      {Number.isNaN(amount) ? (
                        <>
                          VaultX shows <Money amount={balance} currency={currency} />
                        </>
                      ) : difference(amount) === 0 ? (
                        'This is already the balance'
                      ) : (
                        <>
                          {difference(amount) > 0 ? 'Adds' : 'Takes off'}{' '}
                          <Money amount={Math.abs(difference(amount))} currency={currency} />
                        </>
                      )}
                    </p>
                  )}
                  <FormMessage />
                </FormItem>
              )}
            />

            {balance !== undefined && directionField}

            {balance === undefined && (
              <FormField
                control={form.control}
                name="transaction.description"
                render={({ field }) => (
                  <FormItem className="sm:col-span-2">
                    <FormLabel>What was it for?</FormLabel>
                    <FormControl>
                      <Input
                        placeholder="Dinner at Nopa"
                        {...field}
                        onChange={(event) => {
                          field.onChange(event);
                          if (!vendorPicked)
                            set('transaction.vendorId', matchVendor(event.target.value, vendors)?.id ?? null);
                        }}
                      />
                    </FormControl>
                    {purchase && !vendorPicked && vendor && (
                      <p className="text-muted-foreground flex items-center gap-1 text-sm">
                        <Check aria-hidden className="size-4" />
                        Vendor matched: {vendor.name}
                      </p>
                    )}
                    <FormMessage />
                  </FormItem>
                )}
              />
            )}

            <FormField
              control={form.control}
              name="transaction.transactionDate"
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

            {!move && (
              <FormField
                control={form.control}
                name="transaction.paidById"
                render={() => (
                  <FormItem>
                    <FormLabel>Paid by</FormLabel>
                    <Select value={paidById ?? selfId} onValueChange={changePayer}>
                      <FormControl>
                        <SelectTrigger className="w-full">
                          <SelectValue />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value={selfId}>You</SelectItem>
                        {people
                          .filter((person) => !person.isLinked)
                          .map(({ id, name }) => (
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
            )}

            {!move && youPaid && (
              <FormField
                control={form.control}
                name="paidWithChosen"
                render={() => (
                  <FormItem>
                    <FormLabel>
                      {type === 'INCOME' ? 'Received into' : type === 'REFUND' ? 'Refunded to' : 'Paid with'}
                    </FormLabel>
                    <FormControl>
                      <PaidWithPicker
                        cards={cards}
                        accounts={accounts}
                        value={paidWithChosen ? { cardId, accountId } : null}
                        onChange={changeSource}
                        placeholder={type === 'EXPENSE' ? undefined : 'Choose where it went'}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            )}
            {!move && !youPaid && currencyField}

            {purchase && (
              <FormField
                control={form.control}
                name="transaction.vendorId"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Vendor</FormLabel>
                    <Select
                      value={field.value ?? 'none'}
                      onValueChange={(next) => {
                        setVendorPicked(true);
                        field.onChange(next === 'none' ? null : next);
                      }}
                    >
                      <FormControl>
                        <SelectTrigger className="w-full">
                          <SelectValue />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="none">No vendor</SelectItem>
                        {vendors.map(({ id, name }) => (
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
            )}

            {type === 'TRANSFER' && (
              <>
                <FormField
                  control={form.control}
                  name="transaction.accountId"
                  render={() => (
                    <FormItem>
                      <FormLabel>From</FormLabel>
                      <FormControl>
                        <PaidWithPicker
                          cash={false}
                          cards={[]}
                          accounts={accounts}
                          value={{ cardId: null, accountId }}
                          onChange={(next) => changeFrom(next.accountId!)}
                          placeholder="Choose one"
                        />
                      </FormControl>
                      {!accounts.length && <p className="text-muted-foreground text-sm">Add an account first.</p>}
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="transaction.toAccountId"
                  render={() => (
                    <FormItem>
                      <FormLabel>To</FormLabel>
                      <FormControl>
                        <PaidWithPicker
                          cash={false}
                          cards={creditCards}
                          accounts={accounts.filter((account) => account.id !== accountId)}
                          value={{ cardId, accountId: toAccountId }}
                          onChange={(next) => changeDestination((next.cardId ?? next.accountId)!)}
                          placeholder="Choose one"
                        />
                      </FormControl>
                      {accounts.length === 1 && !creditCards.length && (
                        <p className="text-muted-foreground text-sm">Add another account first.</p>
                      )}
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </>
            )}

            {type === 'ADJUSTMENT' && balance === undefined && (
              <>
                <FormField
                  control={form.control}
                  name="transaction.accountId"
                  render={() => (
                    <FormItem>
                      <FormLabel>Card or account</FormLabel>
                      <FormControl>
                        <PaidWithPicker
                          cash={false}
                          cards={creditCards}
                          accounts={accounts}
                          value={{ cardId, accountId }}
                          onChange={(next) => changeAdjusted((next.cardId ?? next.accountId)!)}
                          placeholder="Choose one"
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                {directionField}
              </>
            )}

            {!move && youPaid && paidWithChosen && !cardId && !accountId && currencyField}

            {converts(transaction) && (
              <FormField
                control={form.control}
                name="transaction.toAmount"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Amount received</FormLabel>
                    <div className="[&_span]:text-sm">
                      <FormControl>
                        <AmountInput
                          value={Number.isNaN(field.value) ? null : field.value}
                          onChange={(next) => set('transaction.toAmount', next ?? NaN)}
                          currency={destinationCurrency(transaction)!}
                          aria-label={`Amount received in ${destinationCurrency(transaction)}`}
                          className={smallAmount}
                        />
                      </FormControl>
                    </div>
                    <FormMessage />
                  </FormItem>
                )}
              />
            )}
          </>
        )}

        {more && (
          <Accordion type="single" collapsible value={section} onValueChange={setSection} className="col-span-full">
            {!move && (
              <AccordionItem value="split">
                {sectionTrigger(
                  <Users aria-hidden className="size-4" />,
                  'Split with others',
                  splits.some(({ personId }) => personId !== selfId) ? `${splits.length} people` : undefined,
                )}
                <AccordionContent className="space-y-3">
                  <SplitEditor
                    value={splits}
                    onChange={(next) => set('transaction.splits', next)}
                    total={amount}
                    currency={currency}
                    selfId={selfId}
                    persons={people}
                    othersOweYou={type === 'EXPENSE' && youPaid}
                    aria-invalid={!!splitError}
                  />
                  {splitError && !Number.isNaN(amount) && <p className="text-destructive">{splitError}</p>}
                </AccordionContent>
              </AccordionItem>
            )}

            {!move && ownSplit && (
              <AccordionItem value="categories">
                {sectionTrigger(
                  <Tags aria-hidden className="size-4" />,
                  'Categories',
                  ownSplit.categoryIds.length ? `${ownSplit.categoryIds.length} selected` : undefined,
                )}
                <AccordionContent>
                  <MultiSelect
                    addLabel="Category"
                    searchPlaceholder="Search categories…"
                    emptyText="No categories found."
                    options={categories.map(({ id, name }) => ({ value: id, label: name }))}
                    value={ownSplit.categoryIds}
                    onChange={(categoryIds) =>
                      set(
                        'transaction.splits',
                        splits.map((split) => (split === ownSplit ? { ...split, categoryIds } : split)),
                      )
                    }
                  />
                </AccordionContent>
              </AccordionItem>
            )}

            <AccordionItem value="repeats">
              {sectionTrigger(
                <Repeat aria-hidden className="size-4" />,
                'Repeats',
                schedule ? repeatLabel(schedule) : repeats ? 'On' : undefined,
              )}
              <AccordionContent className="grid items-start gap-4 sm:grid-cols-2">
                {schedule ? (
                  <p className="text-muted-foreground col-span-full">
                    This transaction repeats. Later payments copy the newest one. Change or stop it under{' '}
                    <Link href="/repeating" className="text-foreground underline">
                      Repeating payments
                    </Link>
                    .
                  </p>
                ) : (
                  <Label className="col-span-full cursor-pointer justify-between">
                    Repeat this transaction
                    <Switch checked={!!repeats} onCheckedChange={(next) => set('repeats', next ? monthly : null)} />
                  </Label>
                )}

                {repeats && (
                  <>
                    <FormField
                      control={form.control}
                      name="repeats.interval"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Repeats every</FormLabel>
                          <div className="flex gap-2">
                            <FormControl>
                              <Input
                                type="number"
                                min={1}
                                max={365}
                                className="w-20"
                                {...field}
                                value={Number.isNaN(field.value) ? '' : field.value}
                                onChange={(event) => field.onChange(event.target.valueAsNumber)}
                              />
                            </FormControl>
                            <Select
                              value={repeats.unit}
                              onValueChange={(next) => set('repeats.unit', next as RecurringPaymentInput['unit'])}
                            >
                              <SelectTrigger aria-label="Unit" className="flex-1">
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                {recurringPaymentSchema.shape.unit.options.map((unit) => (
                                  <SelectItem key={unit} value={unit}>
                                    {unit.toLowerCase()}
                                    {repeats.interval !== 1 && 's'}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          </div>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="repeats.endDate"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel className="cursor-pointer">End date (optional)</FormLabel>
                          <div className="flex gap-2">
                            <FormControl>
                              <DatePicker
                                placeholder="Never"
                                value={field.value ? parseISO(field.value) : undefined}
                                onChange={(date) => field.onChange(date ? format(date, 'yyyy-MM-dd') : null)}
                                className="flex-1"
                              />
                            </FormControl>
                            {field.value && (
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                aria-label="Clear end date"
                                onClick={() => field.onChange(null)}
                              >
                                <X />
                              </Button>
                            )}
                          </div>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </>
                )}
              </AccordionContent>
            </AccordionItem>

            {purchase && (
              <AccordionItem value="foreign">
                {sectionTrigger(
                  <Coins aria-hidden className="size-4" />,
                  'Charged in another currency',
                  merchantCurrency ?? undefined,
                )}
                <AccordionContent className="space-y-3">
                  <p className="text-muted-foreground">
                    Use this when the merchant charged in a different currency from the one you paid in, such as a
                    purchase abroad.
                  </p>

                  {merchantCurrency === null ? (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        set('transaction.merchantCurrency', currency === 'EUR' ? DEFAULT_CURRENCY : 'EUR');
                        set('transaction.merchantAmount', NaN);
                      }}
                    >
                      <Plus />
                      Add the merchant&apos;s amount
                    </Button>
                  ) : (
                    <div className="grid grid-cols-[1fr_7rem_auto] items-start gap-2">
                      <FormField
                        control={form.control}
                        name="transaction.merchantAmount"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Amount the merchant charged</FormLabel>
                            <div className="[&_span]:text-sm">
                              <FormControl>
                                <AmountInput
                                  value={Number.isNaN(field.value) ? null : field.value}
                                  onChange={(next) => set('transaction.merchantAmount', next ?? NaN)}
                                  currency={merchantCurrency}
                                  aria-label={`Amount the merchant charged in ${merchantCurrency}`}
                                  className={smallAmount}
                                />
                              </FormControl>
                            </div>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      <FormField
                        control={form.control}
                        name="transaction.merchantCurrency"
                        render={() => (
                          <FormItem>
                            <FormLabel>Currency</FormLabel>
                            <FormControl>
                              <CurrencySelect
                                value={merchantCurrency}
                                onChange={(next) => {
                                  set('transaction.merchantCurrency', next);
                                  set('transaction.merchantAmount', NaN);
                                }}
                              />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        aria-label="Remove the merchant's amount"
                        className="mt-5.5"
                        onClick={() => {
                          set('transaction.merchantCurrency', null);
                          set('transaction.merchantAmount', null);
                        }}
                      >
                        <X />
                      </Button>
                    </div>
                  )}
                </AccordionContent>
              </AccordionItem>
            )}
          </Accordion>
        )}

        <FormField
          control={form.control}
          name="transaction.notes"
          render={({ field }) => (
            <FormItem className="col-span-full">
              <FormLabel>{type === 'ADJUSTMENT' ? 'Note' : 'Notes'}</FormLabel>
              <FormControl>
                <Textarea {...field} value={field.value ?? ''} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <DialogFooter className="col-span-full">
          {type !== 'ADJUSTMENT' && (
            <Button type="button" variant="link" className="has-[>svg]:px-0 sm:mr-auto" onClick={() => setMore(!more)}>
              {more ? <ArrowLeft aria-hidden /> : <Settings2 aria-hidden />}
              {more ? 'Back' : 'More options'}
            </Button>
          )}
          <DialogClose asChild>
            <Button type="button" variant="outline">
              <X aria-hidden />
              Cancel
            </Button>
          </DialogClose>
          <SubmitButton
            icon={Check}
            pendingLabel="Saving…"
            pending={form.formState.isSubmitting}
            disabled={balance !== undefined && difference(amount) === 0}
          >
            Save
          </SubmitButton>
        </DialogFooter>
      </form>
    </Form>
  );
}
