import Link from 'next/link';
import { redirect } from 'next/navigation';

import { getCurrentUser } from '@/prisma/data/session';

import { LoginForm } from '@/components/forms/login-form';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

export default async function LoginPage() {
  if (await getCurrentUser()) redirect('/');

  return (
    <div className="flex w-full flex-col gap-4">
      <Card>
        <CardHeader>
          <CardTitle>
            <h1 className="text-xl leading-none font-semibold">Welcome back</h1>
          </CardTitle>
          <CardDescription>Log in to your VaultX account.</CardDescription>
        </CardHeader>
        <CardContent>
          <LoginForm />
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
