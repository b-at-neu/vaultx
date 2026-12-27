import { requireUser } from '@/prisma/data/session';
import { getTransactionOptions } from '@/prisma/data/transaction';

import { AppHeader } from '@/components/layouts/app-header';

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();

  // Not awaited, so no page waits for the dialog's choices.
  const transactionOptions = getTransactionOptions(user.id);

  return (
    <>
      <AppHeader user={{ name: user.name, email: user.email }} transactionOptions={transactionOptions} />
      <main className="mx-auto flex w-full max-w-6xl flex-col gap-4 px-4 pt-8 pb-16">{children}</main>
    </>
  );
}
