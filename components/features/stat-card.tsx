import * as React from 'react';

import { cn } from '@/lib/utils';

import { Card } from '@/components/ui/card';

/** Stat card with a label, prominent value, optional top-right badge, and optional subline. */
export function StatCard({
  label,
  value,
  badge,
  subline,
  className,
  ...props
}: { label: string; value: React.ReactNode; badge?: React.ReactNode; subline?: React.ReactNode } & React.ComponentProps<
  typeof Card
>) {
  return (
    <Card className={cn('gap-3 px-5 py-4', className)} {...props}>
      <div className="flex items-start justify-between gap-2">
        <span className="text-muted-foreground text-sm font-medium">{label}</span>
        {badge !== undefined && <div className="shrink-0">{badge}</div>}
      </div>
      <div className="text-3xl font-semibold tabular-nums">{value}</div>
      {subline !== undefined && <div className="text-muted-foreground text-sm">{subline}</div>}
    </Card>
  );
}
