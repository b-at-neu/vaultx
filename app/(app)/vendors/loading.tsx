import { Skeleton } from '@/components/ui/skeleton';

export default function VendorsLoading() {
  return (
    <div role="status" aria-label="Loading vendors" className="flex flex-col gap-6">
      <Skeleton className="h-14 w-72 max-w-full" />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 6 }, (_, index) => (
          <Skeleton key={index} className="h-32 w-full" />
        ))}
      </div>
    </div>
  );
}
