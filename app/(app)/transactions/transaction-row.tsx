'use client';

import { useState } from 'react';

import { Dialog, DialogContent } from '@/components/ui/dialog';
import { TableRow } from '@/components/ui/table';

/** A row that opens its details dialog on click. `children` needs a `DialogTrigger`, which gets focus back on close. */
export function TransactionRow({ children, details }: { children: React.ReactNode; details: React.ReactNode }) {
  const [open, setOpen] = useState(false);

  return (
    // Around the row, not inside it, so that clicks in the dialog do not reach the row.
    <Dialog open={open} onOpenChange={setOpen}>
      <TableRow className="cursor-pointer" data-state={open ? 'selected' : undefined} onClick={() => setOpen(true)}>
        {children}
      </TableRow>
      <DialogContent className="flex max-h-[85vh] flex-col gap-0 p-0">{details}</DialogContent>
    </Dialog>
  );
}
