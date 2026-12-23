import Link from 'next/link';
import { redirect } from 'next/navigation';

import { getCurrentUser } from '@/prisma/data/session';

import { SignUpForm } from '@/components/forms/sign-up-form';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

export default async function SignUpPage() {
  if (await getCurrentUser()) redirect('/');

  return (
    <div className="flex w-full flex-col gap-4">
      <Card>
        <CardHeader>
          <CardTitle>
            <h1 className="text-xl leading-none font-semibold">Create your account</h1>
          </CardTitle>
          <CardDescription>Start managing your money with VaultX.</CardDescription>
        </CardHeader>
        <CardContent>
          <SignUpForm />
        </CardContent>
      </Card>
      <p className="text-muted-foreground text-center text-sm">
        Already have an account?{' '}
        <Link href="/login" className="text-foreground underline-offset-4 hover:underline">
          Log in
        </Link>
      </p>
    </div>
  );
}
