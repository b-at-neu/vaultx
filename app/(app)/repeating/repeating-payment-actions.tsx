'use client';

import { useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';

import { zodResolver } from '@hookform/resolvers/zod';
import { format, parseISO } from 'date-fns';
import { Loader2, Pause, Play, X } from 'lucide-react';

import type { RecurringPayment } from '@/prisma/generated/client';
import {
  deleteRecurringPayment,
  setRecurringPaymentActive,
  updateRecurringPayment,
} from '@/prisma/services/recurring-payment';

import { toastResult } from '@/lib/toast';
import { type RecurringPaymentInput, recurringPaymentSchema } from '@/lib/validations';

import { FormattedDate } from '@/components/features/formatted-date';
import { DatePicker } from '@/components/forms/date-picker';
import { FormDialog, FormDialogFooter } from '@/components/forms/form-dialog';
import { Button } from '@/components/ui/button';
import { Form, FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

type Schedule = Pick<RecurringPayment, 'id' | 'interval' | 'unit' | 'startDate' | 'endDate'>;

export function PauseButton({ id, name, active }: { id: string; name: string; active: boolean }) {
  const [pending, setPending] = useState(false);

  // Not a transition: a thrown action must reach the global error handler and leave the page in place.
  const toggle = async () => {
    setPending(true);
    try {
      const result = await setRecurringPaymentActive(id, !active);
      toastResult(result, { success: `${name} ${active ? 'paused' : 'resumed'}` });
    } finally {
      setPending(false);
    }
  };

  return (
    <Button
      variant="ghost"
      size="icon"
      aria-label={`${active ? 'Pause' : 'Resume'} ${name}`}
      disabled={pending}
      onClick={toggle}
    >
      {pending ? <Loader2 className="animate-spin" /> : active ? <Pause /> : <Play />}
    </Button>
  );
}

export function RepeatingPaymentDialog({
  schedule,
  name,
  trigger,
}: {
  schedule: Schedule;
  name: string;
  trigger: React.ReactNode;
}) {
  return (
    <FormDialog trigger={trigger} title={`Edit ${name}`}>
      {(close) => <RepeatingPaymentForm schedule={schedule} name={name} onClose={close} />}
    </FormDialog>
  );
}

function RepeatingPaymentForm({ schedule, name, onClose }: { schedule: Schedule; name: string; onClose: () => void }) {
  const form = useForm<RecurringPaymentInput>({
    resolver: zodResolver(recurringPaymentSchema),
    defaultValues: {
      interval: schedule.interval,
      unit: schedule.unit,
      endDate: schedule.endDate?.toISOString().slice(0, 10) ?? null,
    },
  });
  const interval = useWatch({ control: form.control, name: 'interval' });

  const onSubmit = form.handleSubmit(async (values) => {
    const result = await updateRecurringPayment(schedule.id, values);
    if (toastResult(result, { success: 'Repeating payment saved' })) onClose();
  });

  return (
    <Form {...form}>
      <form onSubmit={onSubmit} noValidate className="grid gap-4">
        <FormField
          control={form.control}
          name="interval"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Repeats every</FormLabel>
              <div className="flex gap-2">
                <FormControl>
                  <Input
                    type="number"
                    min={1}
                    max={365}
                    className="w-24"
                    {...field}
                    value={Number.isNaN(field.value) ? '' : field.value}
                    onChange={(event) => field.onChange(event.target.valueAsNumber)}
                  />
                </FormControl>
                <FormField
                  control={form.control}
                  name="unit"
                  render={({ field: unitField }) => (
                    <Select value={unitField.value} onValueChange={unitField.onChange}>
                      <SelectTrigger aria-label="Unit" className="flex-1">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {recurringPaymentSchema.shape.unit.options.map((unit) => (
                          <SelectItem key={unit} value={unit}>
                            {unit.toLowerCase()}
                            {interval !== 1 && 's'}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                />
              </div>
              <FormDescription>
                Counted from the first payment on <FormattedDate date={schedule.startDate} variant="medium" />. Past
                payments don&apos;t change.
              </FormDescription>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="endDate"
          render={({ field }) => (
            <FormItem>
              <FormLabel className="cursor-pointer">End date (optional)</FormLabel>
              <div className="flex gap-2">
                <FormControl>
                  <DatePicker
                    placeholder="Never"
                    value={field.value ? parseISO(field.value) : undefined}
                    onChange={(date) => field.onChange(date ? format(date, 'yyyy-MM-dd') : null)}
                    className="flex-1"
                  />
                </FormControl>
                {field.value && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label="Clear end date"
                    onClick={() => field.onChange(null)}
                  >
                    <X />
                  </Button>
                )}
              </div>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormDialogFooter
          onClose={onClose}
          disabled={!form.formState.isDirty}
          onDelete={{
            title: `Delete ${name}?`,
            description: 'No new payments will be added. Past payments stay in your transactions.',
            success: 'Repeating payment deleted',
            action: () => deleteRecurringPayment(schedule.id),
          }}
        />
      </form>
    </Form>
  );
}
