import { Skeleton } from '@/components/ui/skeleton';

export default function RepeatingLoading() {
  return (
    <div role="status" aria-label="Loading repeating payments" className="flex flex-col gap-4">
      <Skeleton className="h-14 w-72 max-w-full" />
      <div className="grid gap-4 sm:grid-cols-3">
        {Array.from({ length: 3 }, (_, index) => (
          <Skeleton key={index} className="h-28 w-full" />
        ))}
      </div>
      <div className="flex flex-col gap-2">
        {Array.from({ length: 6 }, (_, index) => (
          <Skeleton key={index} className="h-12 w-full" />
        ))}
      </div>
    </div>
  );
}
