'use client';

import { useForm } from 'react-hook-form';

import { zodResolver } from '@hookform/resolvers/zod';
import { Plus } from 'lucide-react';

import { createAccount, deleteAccount, updateAccount } from '@/prisma/services/account';

import { DEFAULT_CURRENCY } from '@/lib/money';
import { toastResult } from '@/lib/toast';
import { type AccountInput, accountSchema } from '@/lib/validations';

import { CurrencySelect } from '@/components/forms/currency-select';
import { FormDialog, FormDialogFooter } from '@/components/forms/form-dialog';
import { Form, FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Input } from '@/components/ui/input';

type Account = { id: string; name: string; currency: string };

export function AccountDialog({ trigger, account }: { trigger: React.ReactNode; account?: Account }) {
  return (
    <FormDialog trigger={trigger} title={account ? 'Edit account' : 'Add account'}>
      {(close) => <AccountForm account={account} onClose={close} />}
    </FormDialog>
  );
}

function AccountForm({ account, onClose }: { account?: Account; onClose: () => void }) {
  const form = useForm<AccountInput>({
    resolver: zodResolver(accountSchema),
    defaultValues: { name: account?.name ?? '', currency: account?.currency ?? DEFAULT_CURRENCY },
  });

  const onSubmit = form.handleSubmit(async (values) => {
    const result = account ? await updateAccount(account.id, values) : await createAccount(values);
    if (toastResult(result, { success: account ? 'Account saved' : 'Account added' })) onClose();
  });

  return (
    <Form {...form}>
      <form onSubmit={onSubmit} noValidate className="grid gap-4">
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
              <FormControl>
                <CurrencySelect value={field.value} onChange={field.onChange} disabled={!!account} />
              </FormControl>
              {account && (
                <FormDescription>Currency can&apos;t be changed. Add another account instead.</FormDescription>
              )}
              <FormMessage />
            </FormItem>
          )}
        />
        <FormDialogFooter
          onClose={onClose}
          submit={account ? undefined : { icon: Plus, label: 'Add account', pendingLabel: 'Adding…' }}
          disabled={!!account && !form.formState.isDirty}
          onDelete={
            account && {
              title: `Delete ${account.name}?`,
              description:
                'It disappears from your accounts. Past transactions still show it, and debit cards that use it need a new account.',
              success: 'Account deleted',
              action: () => deleteAccount(account.id),
            }
          }
        />
      </form>
    </Form>
  );
}
