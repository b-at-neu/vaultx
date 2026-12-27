'use client';

import Link, { useLinkStatus } from 'next/link';
import type { ReactNode } from 'react';

import { addMonths, format, parseISO } from 'date-fns';
import { ChevronLeft, ChevronRight, Loader2, type LucideIcon } from 'lucide-react';

import { Button } from '@/components/ui/button';

function ArrowIcon({ icon: Icon }: { icon: LucideIcon }) {
  return useLinkStatus().pending ? <Loader2 className="animate-spin" aria-hidden /> : <Icon aria-hidden />;
}

/**
 * Previous/next month control. Without `onChange`, the arrows are links that set `?month=YYYY-MM`.
 * `children` replaces the month text, and both arrows are disabled for the month `all`.
 */
export function MonthSwitcher({
  month,
  onChange,
  children,
}: {
  month: string;
  onChange?: (month: string) => void;
  children?: ReactNode;
}) {
  // `all` isn't a date, so it must not be parsed or formatted.
  const date = month === 'all' ? null : parseISO(month);

  const arrow = (step: number, label: string, Icon: LucideIcon) => {
    const next = date && format(addMonths(date, step), 'yyyy-MM');

    if (onChange || !next)
      return (
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          aria-label={label}
          disabled={!next}
          onClick={() => next && onChange?.(next)}
        >
          <Icon aria-hidden />
        </Button>
      );

    return (
      <Button asChild variant="ghost" size="icon-sm">
        <Link href={`?month=${next}`} replace scroll={false} aria-label={label}>
          <ArrowIcon icon={Icon} />
        </Link>
      </Button>
    );
  };

  return (
    <div role="group" aria-label="Month" className="bg-card flex h-9 items-center rounded-md border shadow-xs">
      {arrow(-1, 'Previous month', ChevronLeft)}
      <span aria-live="polite" className="min-w-32 text-center text-sm font-semibold">
        {children ?? (date ? format(date, 'MMMM yyyy') : 'All time')}
      </span>
      {arrow(1, 'Next month', ChevronRight)}
    </div>
  );
}
