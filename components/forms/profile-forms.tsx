'use client';

import { useForm } from 'react-hook-form';

import { zodResolver } from '@hookform/resolvers/zod';
import { Check } from 'lucide-react';
import { toast } from 'sonner';

import { updateEmail, updateName } from '@/prisma/services/user';

import { toastResult } from '@/lib/toast';
import { profileSchema } from '@/lib/validations';

import { SubmitButton } from '@/components/forms/submit-button';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Input } from '@/components/ui/input';

export function ProfileNameForm({ name }: { name: string }) {
  const form = useForm<{ name: string }>({
    resolver: zodResolver(profileSchema.pick({ name: true })),
    defaultValues: { name },
  });

  const onSubmit = form.handleSubmit(async (values) => {
    try {
      const result = await updateName(values.name);
      if (result) toastResult(result);
      else {
        toastResult(undefined, { success: 'Saved' });
        form.reset(values);
      }
    } catch {
      toast.error('Something went wrong. Please try again.');
    }
  });

  return (
    <Form {...form}>
      <form onSubmit={onSubmit} className="flex items-end gap-2">
        <FormField
          control={form.control}
          name="name"
          render={({ field }) => (
            <FormItem className="flex-1">
              <FormLabel>Name</FormLabel>
              <FormControl>
                <Input {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <SubmitButton
          icon={Check}
          pendingLabel="Saving…"
          pending={form.formState.isSubmitting}
          disabled={!form.formState.isDirty}
        >
          Save
        </SubmitButton>
      </form>
    </Form>
  );
}

export function ProfileEmailForm({ email }: { email: string }) {
  const form = useForm<{ email: string }>({
    resolver: zodResolver(profileSchema.pick({ email: true })),
    defaultValues: { email },
  });

  const onSubmit = form.handleSubmit(async (values) => {
    try {
      const result = await updateEmail(values.email);
      if (result) toastResult(result);
      else {
        toastResult(undefined, { success: 'Saved' });
        form.reset(values);
      }
    } catch {
      toast.error('Something went wrong. Please try again.');
    }
  });

  return (
    <Form {...form}>
      <form onSubmit={onSubmit} className="flex items-end gap-2">
        <FormField
          control={form.control}
          name="email"
          render={({ field }) => (
            <FormItem className="flex-1">
              <FormLabel>Email</FormLabel>
              <FormControl>
                <Input type="email" autoComplete="email" {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <SubmitButton
          icon={Check}
          pendingLabel="Saving…"
          pending={form.formState.isSubmitting}
          disabled={!form.formState.isDirty}
        >
          Save
        </SubmitButton>
      </form>
    </Form>
  );
}
