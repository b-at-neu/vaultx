'use client';

import { useState } from 'react';
import { useForm } from 'react-hook-form';

import { zodResolver } from '@hookform/resolvers/zod';
import { Check, Plus, X } from 'lucide-react';
import { toast } from 'sonner';

import { createVendor, deleteVendor, updateVendor } from '@/prisma/services/vendor';

import { isErrorType } from '@/lib/action';
import { toastResult } from '@/lib/toast';
import { vendorSchema } from '@/lib/validations';

import { ConfirmDialog } from '@/components/features/confirm-dialog';
import { SubmitButton } from '@/components/forms/submit-button';
import { Badge } from '@/components/ui/badge';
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

type Vendor = { id: string; name: string; matchPatterns: string[] };

export function VendorDialog({ trigger, vendor }: { trigger: React.ReactNode; vendor?: Vendor }) {
  const [open, setOpen] = useState(false);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent aria-describedby={undefined} className="max-h-[calc(100dvh-2rem)] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{vendor ? 'Edit vendor' : 'Add vendor'}</DialogTitle>
        </DialogHeader>
        <VendorForm vendor={vendor} onClose={() => setOpen(false)} />
      </DialogContent>
    </Dialog>
  );
}

function VendorForm({ vendor, onClose }: { vendor?: Vendor; onClose: () => void }) {
  const [draft, setDraft] = useState('');
  const form = useForm({
    resolver: zodResolver(vendorSchema),
    defaultValues: { name: vendor?.name ?? '', matchPatterns: vendor?.matchPatterns ?? [] },
  });

  const setPatterns = (patterns: string[]) =>
    form.setValue('matchPatterns', patterns, { shouldDirty: true, shouldValidate: true });

  const addDraft = () => {
    const pattern = draft.trim();
    setDraft('');
    const patterns = form.getValues('matchPatterns') ?? [];
    if (pattern && !patterns.some((existing) => existing.toLowerCase() === pattern.toLowerCase()))
      setPatterns([...patterns, pattern]);
  };

  const submit = form.handleSubmit(async (values) => {
    try {
      const result = vendor ? await updateVendor(vendor.id, values) : await createVendor(values);
      if (toastResult(result, { success: vendor ? 'Vendor saved' : 'Vendor added' })) onClose();
    } catch {
      toast.error('Something went wrong. Please try again.');
    }
  });

  return (
    <Form {...form}>
      <form
        onSubmit={(event) => {
          addDraft();
          void submit(event);
        }}
        className="grid gap-4"
      >
        <FormField
          control={form.control}
          name="name"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Name</FormLabel>
              <FormControl>
                <Input placeholder="Amazon" {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="matchPatterns"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Match patterns</FormLabel>
              {!!field.value?.length && (
                <div className="flex flex-wrap gap-1">
                  {field.value.map((pattern) => (
                    <Badge key={pattern} variant="outline" className="font-mono break-all whitespace-normal">
                      {pattern}
                      <button
                        type="button"
                        className="hover:text-destructive cursor-pointer rounded-full"
                        aria-label={`Remove ${pattern}`}
                        onClick={() => {
                          setPatterns((field.value ?? []).filter((existing) => existing !== pattern));
                          form.setFocus('matchPatterns');
                        }}
                      >
                        <X className="size-3" aria-hidden />
                      </button>
                    </Badge>
                  ))}
                </div>
              )}
              <div className="flex gap-2">
                <FormControl>
                  <Input
                    ref={field.ref}
                    placeholder="AMZN MKTP"
                    maxLength={100}
                    value={draft}
                    onChange={(event) => setDraft(event.target.value)}
                    onKeyDown={(event) => {
                      if (event.key !== 'Enter') return;
                      event.preventDefault();
                      addDraft();
                    }}
                  />
                </FormControl>
                <Button type="button" variant="outline" onClick={addDraft}>
                  Add
                </Button>
              </div>
              <FormDescription>
                Text to look for in bank descriptions. Upper and lower case don&apos;t matter.
              </FormDescription>
              <FormMessage />
            </FormItem>
          )}
        />
        <DialogFooter>
          {vendor && (
            <ConfirmDialog
              trigger={
                <Button type="button" variant="destructive" className="sm:mr-auto">
                  Delete
                </Button>
              }
              title={`Delete ${vendor.name}?`}
              description="It disappears from your vendors. Past transactions still show it."
              successMessage="Vendor deleted"
              onConfirm={async () => {
                try {
                  const result = await deleteVendor(vendor.id);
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
            icon={vendor ? Check : Plus}
            pendingLabel={vendor ? 'Saving…' : 'Adding…'}
            pending={form.formState.isSubmitting}
            disabled={!!vendor && !form.formState.isDirty && !draft.trim()}
          >
            {vendor ? 'Save' : 'Add vendor'}
          </SubmitButton>
        </DialogFooter>
      </form>
    </Form>
  );
}
