import { PageSkeleton, TableSkeleton } from '@/components/features/page-skeletons';

export default function CategoriesLoading() {
  return (
    <PageSkeleton label="Loading categories" action>
      <TableSkeleton rows={8} />
    </PageSkeleton>
  );
}
