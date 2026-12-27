import Link from 'next/link';
import { redirect } from 'next/navigation';

import { BypassLogin } from '@/app/(auth)/login/bypass-login';

import { getCurrentUser } from '@/prisma/data/session';
import { listBypassLoginUsers } from '@/prisma/data/user';

import { LoginForm } from '@/components/forms/login-form';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

export default async function LoginPage() {
  if (await getCurrentUser()) redirect('/');

  const users = await listBypassLoginUsers();

  return (
    <div className="flex w-full flex-col gap-4">
      <Card>
        <CardHeader>
          <CardTitle>
            <h1 className="text-xl leading-none font-semibold">Welcome back</h1>
          </CardTitle>
          <CardDescription>Log in to your VaultX account.</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <LoginForm />
          {users && <BypassLogin users={users} />}
        </CardContent>
      </Card>
      <p className="text-muted-foreground text-center text-sm">
        Don&apos;t have an account?{' '}
        <Link href="/sign-up" className="text-foreground underline-offset-4 hover:underline">
          Sign up
        </Link>
      </p>
    </div>
  );
}
