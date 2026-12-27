import { PageSkeleton } from '@/components/features/page-skeletons';
import { Skeleton } from '@/components/ui/skeleton';

export default function ProfileLoading() {
  return (
    <PageSkeleton label="Loading profile">
      <div className="grid gap-4 md:grid-cols-2">
        <Skeleton className="h-36 rounded-xl" />
        <Skeleton className="h-52 rounded-xl" />
      </div>
      <Skeleton className="h-64 rounded-xl" />
    </PageSkeleton>
  );
}
