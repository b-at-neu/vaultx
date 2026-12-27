'use client';

import { Suspense, use, useState } from 'react';

import type { TransactionOptions, ViewerTransaction } from '@/prisma/data/transaction';

import type { TransactionInput } from '@/lib/validations';

import { PaybackForm } from '@/components/forms/payback-form';
import { TransactionForm } from '@/components/forms/transaction-form';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Skeleton } from '@/components/ui/skeleton';

export function TransactionDialog({
  options,
  trigger,
  repeating,
  title = 'New transaction',
  start,
  transaction,
  duplicate,
}: {
  options: Promise<TransactionOptions>;
  trigger: React.ReactNode;
  repeating?: boolean;
  title?: string;
  start?: Partial<TransactionInput> & { balance?: number };
  transaction?: ViewerTransaction;
  duplicate?: boolean;
}) {
  const [open, setOpen] = useState(false);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent
        aria-describedby={undefined}
        className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-2xl lg:max-w-3xl"
      >
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
        </DialogHeader>
        <Suspense fallback={<FormSkeleton types={!start && transaction?.type !== 'SETTLEMENT'} />}>
          <LoadedForm
            options={options}
            onClose={() => setOpen(false)}
            repeating={repeating}
            start={start}
            transaction={transaction}
            duplicate={duplicate}
          />
        </Suspense>
      </DialogContent>
    </Dialog>
  );
}

function LoadedForm({
  options,
  onClose,
  repeating,
  start,
  transaction,
  duplicate,
}: {
  options: Promise<TransactionOptions>;
  onClose: () => void;
  repeating?: boolean;
  start?: Partial<TransactionInput> & { balance?: number };
  transaction?: ViewerTransaction;
  duplicate?: boolean;
}) {
  const loaded = use(options);
  const choices = { ...loaded };

  // An edit can keep what was deleted since. A duplicate is a new transaction, so it only offers what still exists.
  if (transaction && !duplicate) {
    const { vendor, card, account, toAccount, paidBy, splits } = transaction;
    const add = <T extends { id: string }>(list: T[], used: (T | null)[]) =>
      [...list, ...used.filter((item) => item !== null)].filter(
        (item, index, all) => all.findIndex(({ id }) => id === item.id) === index,
      );
    const people = [
      { id: paidBy.id, name: paidBy.name, isLinked: paidBy.isLinked },
      ...splits.map(({ person, isLinked }) => ({ ...person, isLinked })),
    ];

    choices.vendors = add(loaded.vendors, [vendor]);
    choices.cards = add(loaded.cards, [card]);
    choices.accounts = add(loaded.accounts, [account, toAccount]);
    choices.people = add(
      loaded.people,
      people.filter(({ id }) => id !== loaded.selfId),
    );
    choices.categories = add(
      loaded.categories,
      splits.flatMap(({ categories }) => categories),
    );
  }

  if (transaction?.type === 'SETTLEMENT') {
    const other = transaction.paidById === choices.selfId ? transaction.splits[0].person : transaction.paidBy;
    const person = choices.people.find(({ id }) => id === other.id);
    if (!person) return <p>{other.name} was deleted, so this payback can&apos;t be duplicated.</p>;

    return (
      <PaybackForm
        person={person}
        selfId={choices.selfId}
        accounts={choices.accounts}
        onClose={onClose}
        transaction={transaction}
        duplicate={duplicate}
      />
    );
  }

  return (
    <TransactionForm
      options={choices}
      onClose={onClose}
      repeating={repeating}
      start={start}
      transaction={transaction}
      duplicate={duplicate}
    />
  );
}

function FormSkeleton({ types }: { types: boolean }) {
  return (
    <div className="grid gap-4">
      {types && (
        <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
          {Array.from({ length: 5 }, (_, index) => (
            <Skeleton key={index} className="h-9" />
          ))}
        </div>
      )}
      <Skeleton className="h-20" />
      <div className="grid gap-4 sm:grid-cols-3">
        <Skeleton className="h-14 sm:col-span-2" />
        {Array.from({ length: 4 }, (_, index) => (
          <Skeleton key={index} className="h-14" />
        ))}
      </div>
      <Skeleton className="h-14" />
    </div>
  );
}
