'use client';

import { useState, useTransition } from 'react';
import { useForm } from 'react-hook-form';

import { zodResolver } from '@hookform/resolvers/zod';
import { Check, Loader2, LogOut } from 'lucide-react';
import { toast } from 'sonner';

import { signOut } from '@/prisma/services/auth-actions';
import { updateEmail, updateName } from '@/prisma/services/user';

import { toastResult } from '@/lib/toast';
import { profileSchema } from '@/lib/validations';

import { SubmitButton } from '@/components/forms/submit-button';
import { Button } from '@/components/ui/button';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Input } from '@/components/ui/input';

export function SignOutButton() {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  return (
    <div className="flex flex-col items-end gap-1">
      <Button
        variant="destructive"
        size="sm"
        disabled={pending}
        onClick={() =>
          startTransition(async () => {
            const result = await signOut();
            setError(result.error);
          })
        }
      >
        {pending ? <Loader2 className="animate-spin" aria-hidden /> : <LogOut aria-hidden />}
        {pending ? 'Signing out…' : 'Sign out'}
      </Button>
      {error && (
        <p role="alert" className="text-destructive text-xs">
          {error}
        </p>
      )}
    </div>
  );
}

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
      <form onSubmit={onSubmit}>
        <FormField
          control={form.control}
          name="name"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Name</FormLabel>
              <div className="flex gap-2">
                <FormControl>
                  <Input {...field} />
                </FormControl>
                <SubmitButton
                  icon={Check}
                  pendingLabel="Saving…"
                  pending={form.formState.isSubmitting}
                  disabled={!form.formState.isDirty}
                >
                  Save
                </SubmitButton>
              </div>
              <FormMessage />
            </FormItem>
          )}
        />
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
      <form onSubmit={onSubmit}>
        <FormField
          control={form.control}
          name="email"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Email</FormLabel>
              <div className="flex gap-2">
                <FormControl>
                  <Input type="email" autoComplete="email" {...field} />
                </FormControl>
                <SubmitButton
                  icon={Check}
                  pendingLabel="Saving…"
                  pending={form.formState.isSubmitting}
                  disabled={!form.formState.isDirty}
                >
                  Save
                </SubmitButton>
              </div>
              <FormMessage />
            </FormItem>
          )}
        />
      </form>
    </Form>
  );
}
