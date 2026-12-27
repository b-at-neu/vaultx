'use client';

import { useState } from 'react';

import { ArrowLeftRight } from 'lucide-react';

import { PaybackForm } from '@/components/forms/payback-form';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';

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
