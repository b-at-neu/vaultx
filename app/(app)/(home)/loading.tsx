import { CardGridSkeleton, PageSkeleton, StatCardsSkeleton } from '@/components/features/page-skeletons';
import { Skeleton } from '@/components/ui/skeleton';

export default function HomeLoading() {
  return (
    <PageSkeleton label="Loading overview" action>
      <StatCardsSkeleton count={4} />
      <div className="grid items-start gap-4 lg:grid-cols-3">
        <div className="grid gap-4 lg:col-span-2">
          <Skeleton className="h-64 rounded-xl" />
          <Skeleton className="h-96 rounded-xl" />
        </div>
        <CardGridSkeleton count={3} className="" cardClassName="h-56" />
      </div>
    </PageSkeleton>
  );
}
