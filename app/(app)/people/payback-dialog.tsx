'use client';

import { ArrowLeftRight } from 'lucide-react';

import { FormDialog } from '@/components/forms/form-dialog';
import { PaybackForm } from '@/components/forms/payback-form';
import { Button } from '@/components/ui/button';

export function PaybackDialog(props: {
  person: { id: string; name: string; isLinked: boolean };
  selfId: string;
  balances: { currency: string; amount: number }[];
  accounts: { id: string; name: string; currency: string }[];
}) {
  return (
    <FormDialog
      trigger={
        <Button variant="outline">
          <ArrowLeftRight aria-hidden />
          Record payback
        </Button>
      }
      title="Record payback"
    >
      {(close) => <PaybackForm {...props} onClose={close} />}
    </FormDialog>
  );
}
