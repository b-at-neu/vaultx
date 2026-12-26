import { Skeleton } from '@/components/ui/skeleton';

export default function PeopleLoading() {
  return (
    <div role="status" aria-label="Loading people" className="flex flex-col gap-6">
      <Skeleton className="h-14 w-72 max-w-full" />
      <div className="grid items-start gap-4 md:grid-cols-[18rem_1fr]">
        <Skeleton className="h-64 w-full" />
        <div className="hidden gap-4 md:grid">
          <Skeleton className="h-48 w-full" />
          <Skeleton className="h-64 w-full" />
        </div>
      </div>
    </div>
  );
}
