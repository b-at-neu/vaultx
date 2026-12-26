import { Skeleton } from '@/components/ui/skeleton';

export default function BudgetsLoading() {
  return (
    <div role="status" aria-label="Loading budgets" className="flex flex-col gap-4">
      <Skeleton className="h-14 w-72 max-w-full" />
      <div className="grid gap-4 sm:grid-cols-3">
        {Array.from({ length: 3 }, (_, index) => (
          <Skeleton key={index} className="h-28 w-full" />
        ))}
      </div>
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 6 }, (_, index) => (
          <Skeleton key={index} className="h-40 w-full" />
        ))}
      </div>
    </div>
  );
}
