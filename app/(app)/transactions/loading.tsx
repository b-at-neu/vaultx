import { PageSkeleton, TableSkeleton } from '@/components/features/page-skeletons';
import { Skeleton } from '@/components/ui/skeleton';

export default function TransactionsLoading() {
  return (
    <PageSkeleton label="Loading transactions">
      <Skeleton className="h-17 rounded-xl" />
      <TableSkeleton rows={8} />
    </PageSkeleton>
  );
}
