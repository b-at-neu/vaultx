'use client';

import { useState } from 'react';
import { useForm } from 'react-hook-form';

import { zodResolver } from '@hookform/resolvers/zod';
import { Plus } from 'lucide-react';

import { createVendor, deleteVendor, updateVendor } from '@/prisma/services/vendor';

import { toastResult } from '@/lib/toast';
import { vendorSchema } from '@/lib/validations';

import { FormDialog, FormDialogFooter } from '@/components/forms/form-dialog';
import { RemovableTag } from '@/components/forms/removable-tag';
import { Button } from '@/components/ui/button';
import { Form, FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Input } from '@/components/ui/input';

type Vendor = { id: string; name: string; matchPatterns: string[] };

export function VendorDialog({ trigger, vendor }: { trigger: React.ReactNode; vendor?: Vendor }) {
  return (
    <FormDialog trigger={trigger} title={vendor ? 'Edit vendor' : 'Add vendor'}>
      {(close) => <VendorForm vendor={vendor} onClose={close} />}
    </FormDialog>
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

  const save = form.handleSubmit(async (values) => {
    const result = vendor ? await updateVendor(vendor.id, values) : await createVendor(values);
    if (toastResult(result, { success: vendor ? 'Vendor saved' : 'Vendor added' })) onClose();
  });

  // A pattern that is typed but not added yet is saved too.
  const onSubmit = (event: React.FormEvent) => {
    addDraft();
    void save(event);
  };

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
                    <RemovableTag
                      key={pattern}
                      label={pattern}
                      onRemove={() => {
                        setPatterns((field.value ?? []).filter((existing) => existing !== pattern));
                        form.setFocus('matchPatterns');
                      }}
                    />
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
                  <Plus aria-hidden />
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
        <FormDialogFooter
          onClose={onClose}
          submit={vendor ? undefined : { icon: Plus, label: 'Add vendor', pendingLabel: 'Adding…' }}
          disabled={!!vendor && !form.formState.isDirty && !draft.trim()}
          onDelete={
            vendor && {
              title: `Delete ${vendor.name}?`,
              description: 'It disappears from your vendors. Past transactions still show it.',
              success: 'Vendor deleted',
              action: () => deleteVendor(vendor.id),
            }
          }
        />
      </form>
    </Form>
  );
}
