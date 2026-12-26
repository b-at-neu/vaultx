'use client';

import Link, { useLinkStatus } from 'next/link';

import { addMonths, format, parseISO } from 'date-fns';
import { ChevronLeft, ChevronRight, Loader2, type LucideIcon } from 'lucide-react';

import { Button } from '@/components/ui/button';

function ArrowIcon({ icon: Icon }: { icon: LucideIcon }) {
  return useLinkStatus().pending ? <Loader2 className="animate-spin" aria-hidden /> : <Icon aria-hidden />;
}

/** Previous/next month control that sets `?month=YYYY-MM`. */
export function MonthSwitcher({ month }: { month: string }) {
  const date = parseISO(month);

  return (
    <div role="group" aria-label="Month" className="bg-card flex h-9 items-center rounded-md border shadow-xs">
      <Button asChild variant="ghost" size="icon-sm">
        <Link
          href={`?month=${format(addMonths(date, -1), 'yyyy-MM')}`}
          replace
          scroll={false}
          aria-label="Previous month"
        >
          <ArrowIcon icon={ChevronLeft} />
        </Link>
      </Button>
      <span aria-live="polite" className="min-w-32 text-center text-sm font-semibold">
        {format(date, 'MMMM yyyy')}
      </span>
      <Button asChild variant="ghost" size="icon-sm">
        <Link href={`?month=${format(addMonths(date, 1), 'yyyy-MM')}`} replace scroll={false} aria-label="Next month">
          <ArrowIcon icon={ChevronRight} />
        </Link>
      </Button>
    </div>
  );
}
