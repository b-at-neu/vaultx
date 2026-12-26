'use client';

import { type ComponentProps, useState } from 'react';
import { type Path, type PathValue, useForm, useWatch } from 'react-hook-form';

import { zodResolver } from '@hookform/resolvers/zod';
import { format, parseISO } from 'date-fns';
import { Check, ChevronDown, CreditCard, Landmark, Plus, X } from 'lucide-react';

import type { TransactionOptions } from '@/prisma/data/transaction';
import { createRecurringPayment } from '@/prisma/services/recurring-payment';
import { createTransaction } from '@/prisma/services/transaction';

import currencies from '@/lib/currencies.json';
import { DEFAULT_CURRENCY, isSplitEvenly, splitEvenly } from '@/lib/money';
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

import { AmountInput } from '@/components/forms/amount-input';
import { CurrencySelect } from '@/components/forms/currency-select';
import { DatePicker } from '@/components/forms/date-picker';
import { MultiSelect } from '@/components/forms/multi-select';
import { PaidWithPicker } from '@/components/forms/paid-with-picker';
import { SplitEditor } from '@/components/forms/split-editor';
import { SubmitButton } from '@/components/forms/submit-button';
import { Button } from '@/components/ui/button';
import { DialogClose, DialogFooter } from '@/components/ui/dialog';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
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

const digitsOf = (currency: string) => currencies.find(({ code }) => code === currency)!.digits;

/** Transfers and adjustments move money between your own cards and accounts, with no payer or splits. */
const isMove = (type: TransactionInput['type']) => type === 'TRANSFER' || type === 'ADJUSTMENT';

export function TransactionForm({ options, onClose }: { options: TransactionOptions; onClose: () => void }) {
  const { selfId, people, cards, accounts, categories, vendors } = options;
  const creditCards = cards.filter((card) => card.type === 'CREDIT');

  const [advanced, setAdvanced] = useState(false);
  const [vendorPicked, setVendorPicked] = useState(false);
  const [lower, setLower] = useState(false);

  const destinationCurrency = ({ toAccountId, cardId }: TransactionInput) =>
    [...accounts, ...creditCards].find(({ id }) => id === (toAccountId ?? cardId))?.currency;
  const converts = (transaction: TransactionInput) =>
    transaction.type === 'TRANSFER' && ![undefined, transaction.currency].includes(destinationCurrency(transaction));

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
            ...(isMove(type) && { splits: [] }),
            ...(type !== 'EXPENSE' && type !== 'REFUND' && { merchantAmount: null, merchantCurrency: null }),
            toAmount: converts(transaction) ? (transaction.toAmount ?? NaN) : null,
          },
        },
        context,
        resolverOptions,
      );
    },
    defaultValues: {
      transaction: {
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
        splits: [{ personId: selfId, amount: NaN, description: null, categoryIds: [] }],
      },
      paidWithChosen: false,
      repeats: null,
    },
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
    set('transaction.accountId', id);
    if (id === toAccountId) set('transaction.toAccountId', null);
    changeCurrency(accounts.find((account) => account.id === id)!.currency);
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
      const result = await createTransaction({
        ...transaction,
        amount: transaction.type === 'ADJUSTMENT' && lower ? -transaction.amount : transaction.amount,
      });
      if (!toastResult(result, { success: 'Transaction saved' })) return;

      // Closed first, so a failed schedule can't lead to saving the transaction twice.
      onClose();
      if (repeats) await createSchedule(result.id, repeats);
    },
    (errors) => {
      const { paidById, vendorId, merchantAmount, merchantCurrency, notes } = errors.transaction ?? {};
      if (paidById || vendorId || merchantAmount || merchantCurrency || notes || errors.repeats) setAdvanced(true);
    },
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

  const notesField = (
    <FormField
      control={form.control}
      name="transaction.notes"
      render={({ field }) => (
        <FormItem>
          <FormLabel>{type === 'ADJUSTMENT' ? 'Note' : 'Notes'}</FormLabel>
          <FormControl>
            <Textarea {...field} value={field.value ?? ''} />
          </FormControl>
          <FormMessage />
        </FormItem>
      )}
    />
  );

  return (
    <Form {...form}>
      <form onSubmit={submit} noValidate className="grid min-w-0 grid-cols-1 gap-4">
        <div role="group" aria-label="Type" className="grid grid-cols-4 gap-2">
          {(['EXPENSE', 'INCOME', 'TRANSFER'] as const).map((option) => (
            <Button
              key={option}
              type="button"
              variant={type === option ? 'default' : 'outline'}
              aria-pressed={type === option}
              onClick={() => changeType(option)}
            >
              {typeLabels[option]}
            </Button>
          ))}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button type="button" variant={type === 'REFUND' || type === 'ADJUSTMENT' ? 'default' : 'outline'}>
                <span className="truncate">
                  {type === 'REFUND' || type === 'ADJUSTMENT' ? typeLabels[type] : 'More'}
                </span>
                <ChevronDown />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuRadioGroup value={type} onValueChange={(next) => changeType(next as typeof type)}>
                <DropdownMenuRadioItem value="REFUND">{typeLabels.REFUND}</DropdownMenuRadioItem>
                <DropdownMenuRadioItem value="ADJUSTMENT">{typeLabels.ADJUSTMENT}</DropdownMenuRadioItem>
              </DropdownMenuRadioGroup>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>

        <FormField
          control={form.control}
          name="transaction.amount"
          render={({ field }) => (
            <FormItem>
              <FormControl>
                <AmountInput
                  ref={field.ref}
                  autoFocus
                  value={Number.isNaN(field.value) ? null : field.value}
                  onChange={(next) => changeAmount(next ?? NaN)}
                  onBlur={field.onBlur}
                  currency={currency}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="transaction.description"
          render={({ field }) => (
            <FormItem>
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

        <div className="grid items-start gap-4 sm:grid-cols-2">
          <FormField
            control={form.control}
            name="transaction.transactionDate"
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

          {type === 'TRANSFER' && (
            <>
              <FormField
                control={form.control}
                name="transaction.accountId"
                render={() => (
                  <FormItem>
                    <FormLabel>From</FormLabel>
                    <FormControl>
                      <SourceSelect accounts={accounts} value={accountId} onChange={changeFrom} />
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
                      <SourceSelect
                        cards={creditCards}
                        accounts={accounts.filter((account) => account.id !== accountId)}
                        value={toAccountId ?? cardId}
                        onChange={changeDestination}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </>
          )}

          {type === 'ADJUSTMENT' && (
            <FormField
              control={form.control}
              name="transaction.accountId"
              render={() => (
                <FormItem>
                  <FormLabel>Card or account</FormLabel>
                  <FormControl>
                    <SourceSelect
                      cards={creditCards}
                      accounts={accounts}
                      value={accountId ?? cardId}
                      onChange={changeAdjusted}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          )}
        </div>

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
                      className={smallAmount}
                    />
                  </FormControl>
                </div>
                <FormMessage />
              </FormItem>
            )}
          />
        )}

        {type === 'ADJUSTMENT' && (
          <>
            <div role="group" aria-label="Direction" className="grid grid-cols-2 gap-2">
              {[false, true].map((option) => (
                <Button
                  key={String(option)}
                  type="button"
                  variant={lower === option ? 'default' : 'outline'}
                  aria-pressed={lower === option}
                  className="h-auto whitespace-normal"
                  onClick={() => setLower(option)}
                >
                  {cardId ? `${option ? 'Raise' : 'Lower'} what you owe` : `${option ? 'Lower' : 'Raise'} the balance`}
                </Button>
              ))}
            </div>
            {notesField}
          </>
        )}

        {!move && ownSplit && (
          <div className="grid gap-2">
            <Label htmlFor="transaction-categories">Categories</Label>
            <MultiSelect
              id="transaction-categories"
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
          </div>
        )}

        {!move && (
          <div className="grid gap-2">
            <SplitEditor
              value={splits}
              onChange={(next) => set('transaction.splits', next)}
              total={amount}
              currency={currency}
              selfId={selfId}
              persons={people}
              advanced={advanced}
              othersOweYou={type === 'EXPENSE' && youPaid}
              aria-invalid={!!splitError}
            />
            {splitError && !Number.isNaN(amount) && <p className="text-destructive text-sm">{splitError}</p>}
          </div>
        )}

        {type !== 'ADJUSTMENT' && (
          <Button type="button" variant="ghost" aria-expanded={advanced} onClick={() => setAdvanced(!advanced)}>
            <ChevronDown className={cn(advanced && 'rotate-180')} />
            Advanced options
          </Button>
        )}

        {type !== 'ADJUSTMENT' && advanced && (
          <>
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

            {purchase && (
              <>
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

                {merchantCurrency === null ? (
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => {
                      set('transaction.merchantCurrency', currency === 'EUR' ? DEFAULT_CURRENCY : 'EUR');
                      set('transaction.merchantAmount', NaN);
                    }}
                  >
                    <Plus />
                    Add merchant amount
                  </Button>
                ) : (
                  <div className="grid grid-cols-[1fr_7rem_auto] items-start gap-2">
                    <FormField
                      control={form.control}
                      name="transaction.merchantAmount"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Merchant amount</FormLabel>
                          <div className="[&_span]:text-sm">
                            <FormControl>
                              <AmountInput
                                value={Number.isNaN(field.value) ? null : field.value}
                                onChange={(next) => set('transaction.merchantAmount', next ?? NaN)}
                                currency={merchantCurrency}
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
                      aria-label="Remove merchant amount"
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
              </>
            )}

            <Label className="justify-between">
              Repeats
              <Switch
                checked={!!repeats}
                onCheckedChange={(next) => set('repeats', next ? { interval: 1, unit: 'MONTH', endDate: null } : null)}
              />
            </Label>

            {repeats && (
              <div className="grid items-start gap-4 sm:grid-cols-2">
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
                      <FormLabel>End date (optional)</FormLabel>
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
              </div>
            )}

            {notesField}
          </>
        )}

        <DialogFooter>
          <DialogClose asChild>
            <Button type="button" variant="outline">
              <X aria-hidden />
              Cancel
            </Button>
          </DialogClose>
          <SubmitButton icon={Check} pendingLabel="Saving…" pending={form.formState.isSubmitting}>
            Save
          </SubmitButton>
        </DialogFooter>
      </form>
    </Form>
  );
}

/** A picker for accounts and credit cards, without the cash choice of `PaidWithPicker`. */
function SourceSelect({
  cards = [],
  accounts,
  value,
  onChange,
  ...props
}: {
  cards?: { id: string; name: string; currency: string }[];
  accounts: { id: string; name: string; currency: string }[];
  value: string | null;
  onChange: (id: string) => void;
} & Omit<ComponentProps<typeof SelectTrigger>, 'value' | 'onChange'>) {
  const groups = [
    { label: 'Cards', Icon: CreditCard, options: cards },
    { label: 'Accounts', Icon: Landmark, options: accounts },
  ].filter(({ options }) => options.length > 0);

  return (
    <Select value={value ?? ''} onValueChange={onChange}>
      <SelectTrigger {...props} className="w-full min-w-0">
        <SelectValue placeholder="Choose one" />
      </SelectTrigger>
      <SelectContent position="popper" className="max-w-(--radix-select-trigger-width)">
        {groups.map(({ label, Icon, options }) => (
          <SelectGroup key={label}>
            <SelectLabel>{label}</SelectLabel>
            {options.map(({ id, name, currency }) => (
              <SelectItem key={id} value={id} textValue={name}>
                <Icon aria-hidden />
                <span className="truncate">{name}</span>
                <span className="text-muted-foreground text-xs">{currency}</span>
              </SelectItem>
            ))}
          </SelectGroup>
        ))}
      </SelectContent>
    </Select>
  );
}
