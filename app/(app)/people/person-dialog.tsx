'use client';

import { useState } from 'react';
import { useForm } from 'react-hook-form';

import { zodResolver } from '@hookform/resolvers/zod';
import { Check, Trash2, UserPlus, X } from 'lucide-react';

import { createPerson, deletePerson, updatePerson } from '@/prisma/services/person';

import { isErrorType } from '@/lib/action';
import { toastResult } from '@/lib/toast';
import { personSchema } from '@/lib/validations';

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

type Person = { id: string; name: string; email: string | null; isLinked: boolean; hasBalance: boolean };

export function PersonDialog({ trigger, person }: { trigger: React.ReactNode; person?: Person }) {
  const [open, setOpen] = useState(false);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent aria-describedby={undefined} className="max-h-[calc(100dvh-2rem)] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{person ? 'Edit person' : 'Add person'}</DialogTitle>
        </DialogHeader>
        <PersonForm person={person} onClose={() => setOpen(false)} />
      </DialogContent>
    </Dialog>
  );
}

function PersonForm({ person, onClose }: { person?: Person; onClose: () => void }) {
  const form = useForm({
    resolver: zodResolver(personSchema),
    defaultValues: { name: person?.name ?? '', email: person?.email ?? null },
  });

  const submit = form.handleSubmit(async (values) => {
    const result = person ? await updatePerson(person.id, values) : await createPerson(values);
    if (toastResult(result, { success: person ? 'Person saved' : 'Person added' })) onClose();
  });

  return (
    <Form {...form}>
      <form noValidate onSubmit={submit} className="grid gap-4">
        <FormField
          control={form.control}
          name="name"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Name</FormLabel>
              <FormControl>
                <Input placeholder="Alex" {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="email"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Email (optional)</FormLabel>
              <FormControl>
                <Input
                  {...field}
                  type="email"
                  placeholder="alex@example.com"
                  disabled={person?.isLinked}
                  value={field.value ?? ''}
                  onChange={(event) => field.onChange(event.target.value || null)}
                />
              </FormControl>
              <FormDescription>
                {person?.isLinked
                  ? 'Unlink this person to change their email.'
                  : 'They get a request to link with you. Leave it empty to keep this person to yourself.'}
              </FormDescription>
              <FormMessage />
            </FormItem>
          )}
        />
        <DialogFooter>
          {person && (
            <ConfirmDialog
              trigger={
                <Button type="button" variant="destructive" className="sm:mr-auto">
                  <Trash2 aria-hidden />
                  Delete
                </Button>
              }
              title={`Delete ${person.name}?`}
              description={`They disappear from your people. Past transactions still show them.${
                person.hasBalance ? ' You still have an open balance with them, and it will be hidden.' : ''
              }`}
              successMessage="Person deleted"
              onConfirm={async () => {
                const result = await deletePerson(person.id);
                if (!isErrorType(result)) onClose();
                return result;
              }}
            />
          )}
          <DialogClose asChild>
            <Button type="button" variant="outline">
              <X aria-hidden />
              Cancel
            </Button>
          </DialogClose>
          <SubmitButton
            icon={person ? Check : UserPlus}
            pendingLabel={person ? 'Saving…' : 'Adding…'}
            pending={form.formState.isSubmitting}
            disabled={!!person && !form.formState.isDirty}
          >
            {person ? 'Save' : 'Add person'}
          </SubmitButton>
        </DialogFooter>
      </form>
    </Form>
  );
}
