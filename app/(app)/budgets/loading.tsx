import { CardGridSkeleton, PageSkeleton, StatCardsSkeleton } from '@/components/features/page-skeletons';

export default function BudgetsLoading() {
  return (
    <PageSkeleton label="Loading budgets" action>
      <StatCardsSkeleton count={3} />
      <CardGridSkeleton count={6} className="md:grid-cols-2 lg:grid-cols-3" cardClassName="h-40" />
    </PageSkeleton>
  );
}
