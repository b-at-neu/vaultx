'use client';

import { useState } from 'react';
import { useFormState } from 'react-hook-form';

import { Check, type LucideIcon, Trash2, X } from 'lucide-react';

import { isErrorType } from '@/lib/action';

import { ConfirmDialog } from '@/components/features/confirm-dialog';
import { SubmitButton } from '@/components/forms/submit-button';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';

/** The frame of every add and edit dialog. The children mount on open, so the form always starts fresh. */
export function FormDialog({
  trigger,
  title,
  description,
  className,
  children,
}: {
  trigger: React.ReactNode;
  title: React.ReactNode;
  description?: React.ReactNode;
  className?: string;
  children: (close: () => void) => React.ReactNode;
}) {
  const [open, setOpen] = useState(false);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent className={className} {...(!description && { 'aria-describedby': undefined })}>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          {description && <DialogDescription>{description}</DialogDescription>}
        </DialogHeader>
        {children(() => setOpen(false))}
      </DialogContent>
    </Dialog>
  );
}

/** The footer of a form in a `FormDialog`. It must render inside `<Form>`. */
export function FormDialogFooter({
  onClose,
  submit = { icon: Check, label: 'Save', pendingLabel: 'Saving…' },
  disabled,
  onDelete,
  children,
}: {
  onClose: () => void;
  submit?: { icon: LucideIcon; label: string; pendingLabel: string };
  disabled?: boolean;
  onDelete?: { title: string; description: string; success: string; action: () => Promise<unknown> };
  children?: React.ReactNode;
}) {
  const { isSubmitting } = useFormState();

  return (
    <DialogFooter>
      {onDelete && (
        <ConfirmDialog
          trigger={
            <Button type="button" variant="destructive" className="sm:mr-auto" disabled={isSubmitting}>
              <Trash2 aria-hidden />
              Delete
            </Button>
          }
          title={onDelete.title}
          description={onDelete.description}
          successMessage={onDelete.success}
          onConfirm={async () => {
            const result = await onDelete.action();
            if (!isErrorType(result)) onClose();
            return result;
          }}
        />
      )}
      {children}
      <DialogClose asChild>
        <Button type="button" variant="outline" disabled={isSubmitting}>
          <X aria-hidden />
          Cancel
        </Button>
      </DialogClose>
      <SubmitButton
        icon={submit.icon}
        pendingLabel={submit.pendingLabel}
        pending={isSubmitting}
        disabled={disabled}
      >
        {submit.label}
      </SubmitButton>
    </DialogFooter>
  );
}
