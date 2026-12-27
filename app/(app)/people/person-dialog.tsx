'use client';

import { useForm } from 'react-hook-form';

import { zodResolver } from '@hookform/resolvers/zod';
import { Plus } from 'lucide-react';

import { createPerson, deletePerson, updatePerson } from '@/prisma/services/person';

import { toastResult } from '@/lib/toast';
import { personSchema } from '@/lib/validations';

import { FormDialog, FormDialogFooter } from '@/components/forms/form-dialog';
import { Form, FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Input } from '@/components/ui/input';

type Person = { id: string; name: string; email: string | null; isLinked: boolean; hasBalance: boolean };

export function PersonDialog({ trigger, person }: { trigger: React.ReactNode; person?: Person }) {
  return (
    <FormDialog trigger={trigger} title={person ? 'Edit person' : 'Add person'}>
      {(close) => <PersonForm person={person} onClose={close} />}
    </FormDialog>
  );
}

function PersonForm({ person, onClose }: { person?: Person; onClose: () => void }) {
  const form = useForm({
    resolver: zodResolver(personSchema),
    defaultValues: { name: person?.name ?? '', email: person?.email ?? null },
  });

  const onSubmit = form.handleSubmit(async (values) => {
    const result = person ? await updatePerson(person.id, values) : await createPerson(values);
    if (toastResult(result, { success: person ? 'Person saved' : 'Person added' })) onClose();
  });

  return (
    <Form {...form}>
      <form noValidate onSubmit={onSubmit} className="grid gap-4">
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
        <FormDialogFooter
          onClose={onClose}
          submit={person ? undefined : { icon: Plus, label: 'Add person', pendingLabel: 'Adding…' }}
          disabled={!!person && !form.formState.isDirty}
          onDelete={
            person && {
              title: `Delete ${person.name}?`,
              description: `They disappear from your people. Past transactions still show them.${
                person.hasBalance ? ' You still have an open balance with them, and it will be hidden.' : ''
              }`,
              success: 'Person deleted',
              action: () => deletePerson(person.id),
            }
          }
        />
      </form>
    </Form>
  );
}
