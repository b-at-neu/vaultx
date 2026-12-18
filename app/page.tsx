import { Logo } from '@/components/features/logo';
import { ModeToggle } from '@/components/theme-provider';

export default function HomePage() {
  return (
    <main className="flex min-h-screen items-center justify-center">
      <div className="flex flex-col items-center gap-4">
        <Logo className="size-16" />
        <h1 className="text-3xl font-semibold">VaultX</h1>
        <ModeToggle />
      </div>
    </main>
  );
}
