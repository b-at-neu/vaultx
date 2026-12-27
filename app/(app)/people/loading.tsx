import { PageSkeleton } from '@/components/features/page-skeletons';
import { Skeleton } from '@/components/ui/skeleton';

export default function PeopleLoading() {
  return (
    <PageSkeleton label="Loading people" action>
      <div className="grid items-start gap-4 md:grid-cols-[18rem_1fr]">
        <Skeleton className="h-64 rounded-xl" />
        <div className="hidden gap-4 md:grid">
          <Skeleton className="h-48 rounded-xl" />
          <Skeleton className="h-64 rounded-xl" />
        </div>
      </div>
    </PageSkeleton>
  );
}
