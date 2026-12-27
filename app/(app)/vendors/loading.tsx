import { CardGridSkeleton, PageSkeleton } from '@/components/features/page-skeletons';

export default function VendorsLoading() {
  return (
    <PageSkeleton label="Loading vendors" action>
      <CardGridSkeleton count={6} className="sm:grid-cols-2 lg:grid-cols-3" cardClassName="h-32" />
    </PageSkeleton>
  );
}
