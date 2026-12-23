import Link from 'next/link';

import { Logo } from '@/components/features/logo';

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <main className="flex min-h-screen items-center justify-center p-4">
      <div className="flex w-full max-w-sm flex-col items-center gap-6">
        <Link href="/" className="flex items-center gap-2">
          <Logo className="size-10" />
          <span className="text-2xl font-semibold">VaultX</span>
        </Link>
        {children}
      </div>
    </main>
  );
}
