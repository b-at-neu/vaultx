'use client';

import { useState } from 'react';
import { useForm } from 'react-hook-form';

import { zodResolver } from '@hookform/resolvers/zod';
import { Check, Plus } from 'lucide-react';
import { toast } from 'sonner';

import { createAccount, deleteAccount, updateAccount } from '@/prisma/services/account';

import { isErrorType } from '@/lib/action';
import currencies from '@/lib/currencies.json';
import { DEFAULT_CURRENCY } from '@/lib/money';
import { toastResult } from '@/lib/toast';
import { type AccountInput, accountSchema } from '@/lib/validations';

import { ConfirmDialog } from '@/components/features/confirm-dialog';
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

type Account = { id: string; name: string; currency: string };

export function AccountDialog({ trigger, account }: { trigger: React.ReactNode; account?: Account }) {
  const [open, setOpen] = useState(false);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent aria-describedby={undefined}>
        <DialogHeader>
          <DialogTitle>{account ? 'Edit account' : 'Add account'}</DialogTitle>
        </DialogHeader>
        <AccountForm account={account} onClose={() => setOpen(false)} />
      </DialogContent>
    </Dialog>
  );
}

function AccountForm({ account, onClose }: { account?: Account; onClose: () => void }) {
  const form = useForm<AccountInput>({
    resolver: zodResolver(accountSchema),
    defaultValues: { name: account?.name ?? '', currency: account?.currency ?? DEFAULT_CURRENCY },
  });

  const onSubmit = form.handleSubmit(async (values) => {
    try {
      const result = account ? await updateAccount(account.id, values) : await createAccount(values);
      if (toastResult(result, { success: account ? 'Account saved' : 'Account added' })) onClose();
    } catch {
      toast.error('Something went wrong. Please try again.');
    }
  });

  return (
    <Form {...form}>
      <form onSubmit={onSubmit} className="grid gap-4">
        <FormField
          control={form.control}
          name="name"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Name</FormLabel>
              <FormControl>
                <Input placeholder="Checking" {...field} />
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
              <Select value={field.value} onValueChange={field.onChange} disabled={!!account}>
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
              {account && (
                <FormDescription>Currency can&apos;t be changed. Add another account instead.</FormDescription>
              )}
              <FormMessage />
            </FormItem>
          )}
        />
        <DialogFooter>
          {account && (
            <ConfirmDialog
              trigger={
                <Button type="button" variant="destructive" className="sm:mr-auto">
                  Delete
                </Button>
              }
              title={`Delete ${account.name}?`}
              description="It disappears from your accounts. Past transactions still show it, and debit cards that use it need a new account."
              successMessage="Account deleted"
              onConfirm={async () => {
                try {
                  const result = await deleteAccount(account.id);
                  if (!isErrorType(result)) onClose();
                  return result;
                } catch {
                  return { error: 'Something went wrong. Please try again.' };
                }
              }}
            />
          )}
          <DialogClose asChild>
            <Button type="button" variant="outline">
              Cancel
            </Button>
          </DialogClose>
          <SubmitButton
            icon={account ? Check : Plus}
            pendingLabel={account ? 'Saving…' : 'Adding…'}
            pending={form.formState.isSubmitting}
            disabled={!!account && !form.formState.isDirty}
          >
            {account ? 'Save' : 'Add account'}
          </SubmitButton>
        </DialogFooter>
      </form>
    </Form>
  );
}
