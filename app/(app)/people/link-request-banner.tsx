'use client';

import { useState, useTransition } from 'react';

import { Check, Loader2, X } from 'lucide-react';

import { acceptLinkRequest, declineLinkRequest } from '@/prisma/services/person';

import { toastResult } from '@/lib/toast';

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
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

export function LinkRequestBanner({
  request,
  people,
}: {
  request: { id: string; name: string; email: string };
  people: { id: string; name: string; email: string | null }[];
}) {
  const [open, setOpen] = useState(false);
  const [declining, startDecline] = useTransition();

  return (
    <div className="bg-accent text-accent-foreground mb-4 flex flex-col gap-3 rounded-lg p-4 sm:flex-row sm:items-center">
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold">{`${request.name} wants to link with you`}</p>
        <p className="text-sm break-words">{`${request.email} · Linking shares every split between you, including past ones.`}</p>
      </div>
      <div className="flex justify-end gap-2">
        <Button
          variant="outline"
          disabled={declining}
          aria-busy={declining || undefined}
          onClick={() =>
            startDecline(async () => {
              toastResult(await declineLinkRequest(request.id), { success: 'Request declined' });
            })
          }
        >
          {declining ? <Loader2 className="animate-spin" aria-hidden /> : <X aria-hidden />}
          Decline
        </Button>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button disabled={declining}>
              <Check aria-hidden />
              Accept
            </Button>
          </DialogTrigger>
          <DialogContent aria-describedby={undefined}>
            <DialogHeader>
              <DialogTitle>{`Link with ${request.name}`}</DialogTitle>
            </DialogHeader>
            <AcceptForm request={request} people={people} onClose={() => setOpen(false)} />
          </DialogContent>
        </Dialog>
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
  const [personId, setPersonId] = useState(
    () =>
      (
        people.find(({ email }) => email === request.email.toLowerCase()) ??
        people.find(({ name }) => name.toLowerCase() === request.name.toLowerCase())
      )?.id ?? 'new',
  );
  const [pending, startTransition] = useTransition();

  return (
    <form
      className="grid gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        startTransition(async () => {
          const result = await acceptLinkRequest(request.id, personId === 'new' ? null : personId);
          if (toastResult(result, { success: `Linked with ${request.name}` })) onClose();
        });
      }}
    >
      <div className="grid gap-2">
        <Label htmlFor={`link-${request.id}`}>{`Who is ${request.name} in your people?`}</Label>
        <Select value={personId} onValueChange={setPersonId}>
          <SelectTrigger id={`link-${request.id}`} className="w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="new">{`Add ${request.name} as a new person`}</SelectItem>
            {people.map(({ id, name }) => (
              <SelectItem key={id} value={id}>
                {name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <DialogFooter>
        <DialogClose asChild>
          <Button type="button" variant="outline">
            <X aria-hidden />
            Cancel
          </Button>
        </DialogClose>
        <SubmitButton icon={Check} pendingLabel="Linking…" pending={pending}>
          Accept
        </SubmitButton>
      </DialogFooter>
    </form>
  );
}
