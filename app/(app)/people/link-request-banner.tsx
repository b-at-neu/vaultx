'use client';

import { useState } from 'react';
import { useForm } from 'react-hook-form';

import { Check, Loader2, X } from 'lucide-react';

import { acceptLinkRequest, declineLinkRequest } from '@/prisma/services/person';

import { toastResult } from '@/lib/toast';

import { FormDialog, FormDialogFooter } from '@/components/forms/form-dialog';
import { Button } from '@/components/ui/button';
import { Form, FormControl, FormField, FormItem, FormLabel } from '@/components/ui/form';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

export function LinkRequestBanner({
  request,
  people,
}: {
  request: { id: string; name: string; email: string };
  people: { id: string; name: string; email: string | null }[];
}) {
  const [declining, setDeclining] = useState(false);

  const decline = async () => {
    setDeclining(true);
    try {
      toastResult(await declineLinkRequest(request.id), { success: 'Request declined' });
    } finally {
      setDeclining(false);
    }
  };

  return (
    <div className="bg-accent text-accent-foreground flex flex-col gap-3 rounded-xl px-5 py-4 sm:flex-row sm:items-center">
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold">{`${request.name} wants to link with you`}</p>
        <p className="text-sm break-words">{`${request.email} · Linking shares every split between you, including past ones.`}</p>
      </div>
      <div className="flex justify-end gap-2">
        <Button variant="outline" disabled={declining} aria-busy={declining || undefined} onClick={decline}>
          {declining ? <Loader2 className="animate-spin" aria-hidden /> : <X aria-hidden />}
          Decline
        </Button>
        <FormDialog
          trigger={
            <Button variant="outline" disabled={declining}>
              <Check aria-hidden />
              Accept
            </Button>
          }
          title={`Link with ${request.name}`}
        >
          {(close) => <AcceptForm request={request} people={people} onClose={close} />}
        </FormDialog>
      </div>
    </div>
  );
}

function AcceptForm({
  request,
  people,
  onClose,
}: {
  request: { id: string; name: string; email: string };
  people: { id: string; name: string; email: string | null }[];
  onClose: () => void;
}) {
  const match =
    people.find(({ email }) => email === request.email.toLowerCase()) ??
    people.find(({ name }) => name.toLowerCase() === request.name.toLowerCase());
  const form = useForm<{ personId: string }>({ defaultValues: { personId: match?.id ?? 'new' } });

  const onSubmit = form.handleSubmit(async ({ personId }) => {
    const result = await acceptLinkRequest(request.id, personId === 'new' ? null : personId);
    if (toastResult(result, { success: `Linked with ${request.name}` })) onClose();
  });

  return (
    <Form {...form}>
      <form onSubmit={onSubmit} noValidate className="grid gap-4">
        <FormField
          control={form.control}
          name="personId"
          render={({ field }) => (
            <FormItem>
              <FormLabel>{`Who is ${request.name} in your people?`}</FormLabel>
              <Select value={field.value} onValueChange={field.onChange}>
                <FormControl>
                  <SelectTrigger className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                </FormControl>
                <SelectContent>
                  <SelectItem value="new">{`Add ${request.name} as a new person`}</SelectItem>
                  {people.map(({ id, name }) => (
                    <SelectItem key={id} value={id}>
                      {name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </FormItem>
          )}
        />
        <FormDialogFooter onClose={onClose} submit={{ icon: Check, label: 'Accept', pendingLabel: 'Linking…' }} />
      </form>
    </Form>
  );
}
