import { requireUser } from '@/prisma/data/session';

import { AppHeader } from '@/components/layouts/app-header';

export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await requireUser();

  return (
    <>
      <AppHeader user={{ name: user.name, email: user.email }} />
      <main className="mx-auto w-full max-w-6xl px-4 pt-8 pb-16">
        {children}
      </main>
    </>
  );
}
