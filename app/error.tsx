'use client';

import { RotateCw, TriangleAlert } from 'lucide-react';

import { EmptyState } from '@/components/features/empty-state';
import { Button } from '@/components/ui/button';

export default function ErrorPage({ retry }: { retry: () => void }) {
  return (
    <main className="flex min-h-screen p-4">
      <EmptyState
        icon={TriangleAlert}
        title="Something went wrong"
        description="Please try again."
        action={
          <Button onClick={retry}>
            <RotateCw />
            Try again
          </Button>
        }
      />
    </main>
  );
}
