'use client';

import { Suspense, use, useState } from 'react';

import { Plus } from 'lucide-react';

import type { TransactionOptions } from '@/prisma/data/transaction';

import { TransactionForm } from '@/components/forms/transaction-form';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Skeleton } from '@/components/ui/skeleton';

export function TransactionDialog({ options }: { options: Promise<TransactionOptions> }) {
  const [open, setOpen] = useState(false);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm" aria-label="New transaction">
          <Plus />
          <span className="hidden sm:inline">New transaction</span>
        </Button>
      </DialogTrigger>
      <DialogContent
        aria-describedby={undefined}
        className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-2xl lg:max-w-3xl"
      >
        <DialogHeader>
          <DialogTitle>New transaction</DialogTitle>
        </DialogHeader>
        <Suspense fallback={<FormSkeleton />}>
          <LoadedForm options={options} onClose={() => setOpen(false)} />
        </Suspense>
      </DialogContent>
    </Dialog>
  );
}

function LoadedForm({ options, onClose }: { options: Promise<TransactionOptions>; onClose: () => void }) {
  return <TransactionForm options={use(options)} onClose={onClose} />;
}

function FormSkeleton() {
  return (
    <div className="grid gap-4">
      <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
        {Array.from({ length: 5 }, (_, index) => (
          <Skeleton key={index} className="h-9" />
        ))}
      </div>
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
