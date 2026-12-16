import { ModeToggle } from '@/components/theme-provider';
import { Button } from '@/components/ui/button';

export default function HomePage() {
  return (
    <main className="flex min-h-screen items-center justify-center">
      <div className="flex flex-col items-center gap-4">
        <h1 className="text-3xl font-semibold">VaultX</h1>
        <div className="flex items-center gap-2">
          <Button>Get started</Button>
          <Button variant="outline">Learn more</Button>
          <ModeToggle />
        </div>
      </div>
    </main>
  );
}
