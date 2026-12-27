'use client';

import { useState } from 'react';
import { useForm } from 'react-hook-form';

import { zodResolver } from '@hookform/resolvers/zod';
import { Check, Loader2, LogOut } from 'lucide-react';

import { signOut } from '@/prisma/services/auth-actions';
import { updateEmail, updateName } from '@/prisma/services/user';

import { toastResult } from '@/lib/toast';
import { profileSchema } from '@/lib/validations';

import { SubmitButton } from '@/components/forms/submit-button';
import { Button } from '@/components/ui/button';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Input } from '@/components/ui/input';

export function SignOutButton() {
  const [pending, setPending] = useState(false);

  return (
    <Button
      variant="destructive"
      size="sm"
      disabled={pending}
      onClick={async () => {
        setPending(true);
        try {
          await signOut();
        } finally {
          setPending(false);
        }
      }}
    >
      {pending ? <Loader2 className="animate-spin" aria-hidden /> : <LogOut aria-hidden />}
      {pending ? 'Signing out…' : 'Sign out'}
    </Button>
  );
}

export function ProfileNameForm({ name }: { name: string }) {
  const form = useForm<{ name: string }>({
    resolver: zodResolver(profileSchema.pick({ name: true })),
    defaultValues: { name },
  });

  const onSubmit = form.handleSubmit(async (values) => {
    const result = await updateName(values.name);
    if (result) toastResult(result);
    else {
      toastResult(undefined, { success: 'Saved' });
      form.reset(values);
    }
  });

  return (
    <Form {...form}>
      <form onSubmit={onSubmit} noValidate>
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
                  variant="outline"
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
    const result = await updateEmail(values.email);
    if (result) toastResult(result);
    else {
      toastResult(undefined, { success: 'Saved' });
      form.reset(values);
    }
  });

  return (
    <Form {...form}>
      <form onSubmit={onSubmit} noValidate>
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
                  variant="outline"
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
