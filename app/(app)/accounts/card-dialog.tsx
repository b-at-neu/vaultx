'use client';

import { useState } from 'react';
import { type Resolver, useForm, useWatch } from 'react-hook-form';

import { zodResolver } from '@hookform/resolvers/zod';
import { Check, Plus } from 'lucide-react';
import { toast } from 'sonner';

import { createCard, deleteCard, updateCard } from '@/prisma/services/card';

import { isErrorType } from '@/lib/action';
import currencies from '@/lib/currencies.json';
import { DEFAULT_CURRENCY } from '@/lib/money';
import { toastResult } from '@/lib/toast';
import { type CardInput, cardSchema } from '@/lib/validations';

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

type Props = {
  accounts: { id: string; name: string; currency: string }[];
  card?: { id: string; name: string; type: CardInput['type']; currency: string; account: { id: string } | null };
};

export function CardDialog({ trigger, ...props }: Props & { trigger: React.ReactNode }) {
  const [open, setOpen] = useState(false);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent aria-describedby={undefined}>
        <DialogHeader>
          <DialogTitle>{props.card ? 'Edit card' : 'Add card'}</DialogTitle>
        </DialogHeader>
        <CardForm {...props} onClose={() => setOpen(false)} />
      </DialogContent>
    </Dialog>
  );
}

function CardForm({ accounts, card, onClose }: Props & { onClose: () => void }) {
  type Values = { type: CardInput['type']; name: string; currency: string; accountId: string };
  const form = useForm<Values>({
    // The form holds both variants' fields; the schema drops the one its type doesn't use.
    resolver: zodResolver(cardSchema) as unknown as Resolver<Values>,
    defaultValues: {
      type: card?.type ?? 'CREDIT',
      name: card?.name ?? '',
      currency: card?.currency ?? DEFAULT_CURRENCY,
      accountId: card?.account?.id ?? '',
    },
  });
  const type = useWatch({ control: form.control, name: 'type' });
  const drawableAccounts = card ? accounts.filter(({ currency }) => currency === card.currency) : accounts;

  const onSubmit = form.handleSubmit(async (values) => {
    try {
      const result = card ? await updateCard(card.id, values) : await createCard(values);
      if (toastResult(result, { success: card ? 'Card saved' : 'Card added' })) onClose();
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
                <Input placeholder="Sapphire" {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="type"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Type</FormLabel>
              <Select value={field.value} onValueChange={field.onChange} disabled={!!card}>
                <FormControl>
                  <SelectTrigger className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                </FormControl>
                <SelectContent>
                  <SelectItem value="CREDIT">Credit</SelectItem>
                  <SelectItem value="DEBIT">Debit</SelectItem>
                </SelectContent>
              </Select>
              {card && <FormDescription>Type and currency can&apos;t be changed.</FormDescription>}
              <FormMessage />
            </FormItem>
          )}
        />
        {type === 'CREDIT' ? (
          <FormField
            key="currency"
            control={form.control}
            name="currency"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Currency</FormLabel>
                <Select value={field.value} onValueChange={field.onChange} disabled={!!card}>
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
        ) : (
          <FormField
            key="accountId"
            control={form.control}
            name="accountId"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Draws from</FormLabel>
                <Select value={field.value} onValueChange={field.onChange} disabled={drawableAccounts.length === 0}>
                  <FormControl>
                    <SelectTrigger className="w-full">
                      <SelectValue placeholder="Choose an account" />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    {drawableAccounts.map(({ id, name }) => (
                      <SelectItem key={id} value={id}>
                        {name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {drawableAccounts.length === 0 && (
                  <FormDescription>
                    {card
                      ? `Add a ${card.currency} account first. This card needs one.`
                      : 'Add an account first. A debit card needs one.'}
                  </FormDescription>
                )}
                <FormMessage />
              </FormItem>
            )}
          />
        )}
        <DialogFooter>
          {card && (
            <ConfirmDialog
              trigger={
                <Button type="button" variant="destructive" className="sm:mr-auto">
                  Delete
                </Button>
              }
              title={`Delete ${card.name}?`}
              description="It disappears from your cards. Past transactions still show it."
              successMessage="Card deleted"
              onConfirm={async () => {
                try {
                  const result = await deleteCard(card.id);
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
            icon={card ? Check : Plus}
            pendingLabel={card ? 'Saving…' : 'Adding…'}
            pending={form.formState.isSubmitting}
            disabled={!!card && !form.formState.isDirty}
          >
            {card ? 'Save' : 'Add card'}
          </SubmitButton>
        </DialogFooter>
      </form>
    </Form>
  );
}
