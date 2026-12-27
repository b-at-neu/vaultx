'use client';

import { Suspense, use, useState } from 'react';

import type { TransactionOptions } from '@/prisma/data/transaction';

import type { TransactionInput } from '@/lib/validations';

import { TransactionForm } from '@/components/forms/transaction-form';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Skeleton } from '@/components/ui/skeleton';

export function TransactionDialog({
  options,
  trigger,
  repeating,
  title = 'New transaction',
  start,
}: {
  options: Promise<TransactionOptions>;
  trigger: React.ReactNode;
  repeating?: boolean;
  title?: string;
  start?: Partial<TransactionInput> & { balance?: number };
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
        <Suspense fallback={<FormSkeleton types={!start} />}>
          <LoadedForm options={options} onClose={() => setOpen(false)} repeating={repeating} start={start} />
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
}: {
  options: Promise<TransactionOptions>;
  onClose: () => void;
  repeating?: boolean;
  start?: Partial<TransactionInput> & { balance?: number };
}) {
  return <TransactionForm options={use(options)} onClose={onClose} repeating={repeating} start={start} />;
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
