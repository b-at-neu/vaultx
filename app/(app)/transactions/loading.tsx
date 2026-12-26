import { Skeleton } from '@/components/ui/skeleton';

export default function TransactionsLoading() {
  return (
    <div role="status" aria-label="Loading transactions" className="flex flex-col gap-4">
      <Skeleton className="h-14 w-72 max-w-full" />
      <Skeleton className="h-17 w-full" />
      <div className="flex flex-col gap-2">
        {Array.from({ length: 8 }, (_, index) => (
          <Skeleton key={index} className="h-12 w-full" />
        ))}
      </div>
    </div>
  );
}
