import { CardGridSkeleton, PageSkeleton, StatCardsSkeleton } from '@/components/features/page-skeletons';
import { Skeleton } from '@/components/ui/skeleton';

export default function AccountsLoading() {
  return (
    <PageSkeleton label="Loading accounts and cards" action>
      <StatCardsSkeleton count={3} />
      {Array.from({ length: 2 }, (_, section) => (
        <div key={section} className="grid gap-3">
          <Skeleton className="h-6 w-24" />
          <CardGridSkeleton count={4} className="sm:grid-cols-2 lg:grid-cols-4" cardClassName="h-40" />
        </div>
      ))}
    </PageSkeleton>
  );
}
