import { PageSkeleton, StatCardsSkeleton, TableSkeleton } from '@/components/features/page-skeletons';

export default function RepeatingLoading() {
  return (
    <PageSkeleton label="Loading repeating payments" action>
      <StatCardsSkeleton count={3} />
      <TableSkeleton rows={6} />
    </PageSkeleton>
  );
}
