import { Skeleton } from '@/components/ui/skeleton';

export default function ProfileLoading() {
  return (
    <div role="status" aria-label="Loading profile" className="flex flex-col gap-6">
      <Skeleton className="h-14 w-72 max-w-full" />
      <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
        <Skeleton className="h-56 w-full" />
        <Skeleton className="h-56 w-full" />
      </div>
      <Skeleton className="h-64 w-full" />
    </div>
  );
}
