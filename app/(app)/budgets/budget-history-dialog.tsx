'use client';

import Link, { useLinkStatus } from 'next/link';
import { useSearchParams } from 'next/navigation';

import { History, Loader2 } from 'lucide-react';

import { Dialog, DialogContent } from '@/components/ui/dialog';

function HistoryIcon() {
  return useLinkStatus().pending ? (
    <Loader2 className="size-3.5 animate-spin" aria-hidden />
  ) : (
    <History className="size-3.5" aria-hidden />
  );
}

/** Opens a budget's history. It stretches over the nearest positioned ancestor, so the whole card is clickable. */
export function BudgetHistoryLink({ id, name, month }: { id: string; name: string; month: string }) {
  return (
    <Link
      id={`history-${id}`}
      href={`?month=${month}&budget=${id}`}
      replace
      scroll={false}
      aria-label={`History: ${name}`}
      className="text-primary flex shrink-0 items-center gap-1 text-sm font-medium outline-none after:absolute after:inset-0 after:rounded-xl"
    >
      <HistoryIcon />
      History
    </Link>
  );
}

export function BudgetHistoryDialog({ id, children }: { id: string; children: React.ReactNode }) {
  const searchParams = useSearchParams();

  // Not a router navigation, so that closing doesn't wait for the server.
  function close() {
    const params = new URLSearchParams(searchParams);
    params.delete('budget');
    window.history.replaceState(null, '', `?${params}`);
  }

  return (
    <Dialog open={searchParams.get('budget') === id} onOpenChange={close}>
      <DialogContent
        className="flex max-h-[85vh] flex-col sm:max-w-2xl"
        onOpenAutoFocus={(event) =>
          (event.currentTarget as HTMLElement).querySelector('[data-current]')?.scrollIntoView({ block: 'center' })
        }
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          document.getElementById(`history-${id}`)?.focus();
        }}
      >
        {children}
      </DialogContent>
    </Dialog>
  );
}
