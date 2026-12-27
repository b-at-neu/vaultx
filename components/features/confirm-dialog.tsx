'use client';

import { useState } from 'react';

import { Loader2 } from 'lucide-react';

import type { ErrorType } from '@/lib/action';
import { toastResult } from '@/lib/toast';

import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';

type Props<T> = {
  trigger: React.ReactNode;
  title: string;
  description?: React.ReactNode;
  onConfirm: () => Promise<T | ErrorType>;
  confirmLabel?: string;
  pendingLabel?: string;
  cancelLabel?: string;
  successMessage?: string;
  onUndo?: () => void | Promise<void>;
  variant?: React.ComponentProps<typeof Button>['variant'];
};

/**
 * Shared confirm dialog for destructive actions.
 * @param trigger - element that opens the dialog
 * @param title - dialog heading
 * @param description - optional body copy
 * @param onConfirm - async action; receives error toast on ErrorType, closes on success
 * @param confirmLabel - confirm button label (default "Delete")
 * @param pendingLabel - confirm button label while pending (default "Deleting…")
 * @param cancelLabel - cancel button label (default "Cancel")
 * @param successMessage - toast message on success
 * @param onUndo - optional undo callback forwarded to the success toast
 * @param variant - confirm button variant (default "destructive")
 * @returns the alert dialog with trigger, header, footer, and loading state
 */
export function ConfirmDialog<T>({
  trigger,
  title,
  description,
  onConfirm,
  confirmLabel = 'Delete',
  pendingLabel = 'Deleting…',
  cancelLabel = 'Cancel',
  successMessage,
  onUndo,
  variant = 'destructive',
}: Props<T>) {
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(false);

  // Not a transition: a thrown action must reach the global error handler and leave the page in place.
  const handleConfirm = async () => {
    setPending(true);
    try {
      const result = await onConfirm();
      if (toastResult(result, { success: successMessage, onUndo })) setOpen(false);
    } finally {
      setPending(false);
    }
  };

  return (
    <AlertDialog
      open={open}
      onOpenChange={(val) => {
        if (!pending) setOpen(val);
      }}
    >
      <AlertDialogTrigger asChild>{trigger}</AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          {description ? <AlertDialogDescription>{description}</AlertDialogDescription> : null}
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={pending}>{cancelLabel}</AlertDialogCancel>
          <Button variant={variant} disabled={pending} aria-busy={pending || undefined} onClick={handleConfirm}>
            {pending ? <Loader2 className="animate-spin" aria-hidden /> : null}
            {pending ? pendingLabel : confirmLabel}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
