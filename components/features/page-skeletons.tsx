import { cn } from '@/lib/utils';

import { Card } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';

/** A page while it loads: the header as `PageHeader` lays it out, then the content's placeholders. */
export function PageSkeleton({
  label,
  action,
  children,
}: {
  label: string;
  action?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div role="status" aria-label={label} className="flex flex-col gap-4">
      <div className="mb-2 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="grid gap-1">
          <Skeleton className="h-8 w-48 max-w-full" />
          <Skeleton className="h-5 w-72 max-w-full" />
        </div>
        {action && <Skeleton className="h-9 w-36" />}
      </div>
      {children}
    </div>
  );
}

/** The row of `StatCard`s while it loads. */
export function StatCardsSkeleton({ count }: { count: 3 | 4 }) {
  return (
    <div className={cn('grid gap-4', count === 3 ? 'sm:grid-cols-3' : 'sm:grid-cols-2 lg:grid-cols-4')}>
      {Array.from({ length: count }, (_, index) => (
        <Skeleton key={index} className="h-30 rounded-xl" />
      ))}
    </div>
  );
}

/** A grid of cards while they load. */
export function CardGridSkeleton({
  count,
  className,
  cardClassName,
}: {
  count: number;
  className?: string;
  cardClassName: string;
}) {
  return (
    <div className={cn('grid gap-4', className)}>
      {Array.from({ length: count }, (_, index) => (
        <Skeleton key={index} className={cn('rounded-xl', cardClassName)} />
      ))}
    </div>
  );
}

/** A `DataTable` in its card while it loads. */
export function TableSkeleton({ rows }: { rows: number }) {
  return (
    <Card className="gap-0 divide-y p-0">
      <div className="flex h-10 items-center px-5">
        <Skeleton className="h-4 w-32" />
      </div>
      {Array.from({ length: rows }, (_, index) => (
        <div key={index} className="flex h-13 items-center justify-between gap-4 px-5">
          <Skeleton className="h-4 w-1/2" />
          <Skeleton className="h-4 w-16" />
        </div>
      ))}
    </Card>
  );
}
