'use client';

import * as React from 'react';
import { useFormStatus } from 'react-dom';

import type { LucideIcon } from 'lucide-react';
import { LoaderCircle } from 'lucide-react';

import { Button } from '@/components/ui/button';

/** Submit button that swaps its icon for a spinner and disables itself while pending (own `pending` wins over form status). */
export function SubmitButton({
  icon: Icon,
  pendingLabel,
  pending,
  disabled,
  children,
  ...props
}: Omit<React.ComponentProps<typeof Button>, 'type' | 'asChild'> & {
  icon: LucideIcon;
  pendingLabel: string;
  pending?: boolean;
}) {
  const { pending: formPending } = useFormStatus();
  const isPending = pending ?? formPending;

  return (
    <Button type="submit" disabled={disabled || isPending} aria-busy={isPending || undefined} {...props}>
      {isPending ? <LoaderCircle className="animate-spin" aria-hidden /> : <Icon aria-hidden />}
      {isPending ? pendingLabel : children}
    </Button>
  );
}
