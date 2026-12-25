import { ProfileEmailForm, ProfileNameForm } from '@/app/(app)/profile/profile-forms';
import { LogOut, Monitor } from 'lucide-react';

import { getCurrentUser, listMySessions } from '@/prisma/data/session';
import { signOut } from '@/prisma/services/auth-actions';
import { revokeOtherSessions, revokeSession } from '@/prisma/services/user';

import { describeUserAgent } from '@/lib/user-agent';

import { ConfirmDialog } from '@/components/features/confirm-dialog';
import { PageHeader } from '@/components/layouts/page-header';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';

export default async function ProfilePage() {
  const dateFormatter = new Intl.DateTimeFormat('en-US', { dateStyle: 'medium', timeStyle: 'short' });
  const [user, sessions] = await Promise.all([getCurrentUser(), listMySessions()]);
  if (!user) return null;

  return (
    <div>
      <PageHeader
        title="Profile and sign-in"
        description="Manage your name, email and the devices you're signed in on."
      />
      <div className="flex flex-col gap-6">
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle>Profile</CardTitle>
              <CardDescription>Your name as it appears across VaultX.</CardDescription>
            </CardHeader>
            <CardContent>
              <ProfileNameForm name={user.name} />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Sign-in</CardTitle>
              <CardDescription>How you sign in to VaultX.</CardDescription>
            </CardHeader>
            <CardContent className="grid gap-4">
              <ProfileEmailForm email={user.email} />
              <Separator />
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium">Password</span>
                <span className="text-muted-foreground text-sm">Enabled</span>
              </div>
            </CardContent>
          </Card>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Devices</CardTitle>
            <CardDescription>You&apos;re signed in on these devices.</CardDescription>
            {sessions.length > 1 && (
              <CardAction>
                <ConfirmDialog
                  trigger={
                    <Button variant="destructive" size="sm">
                      Sign out everywhere else
                    </Button>
                  }
                  title="Sign out of all other devices?"
                  description="This ends every session except the one you're using now."
                  confirmLabel="Sign out everywhere else"
                  pendingLabel="Signing out…"
                  successMessage="Signed out of your other devices."
                  onConfirm={revokeOtherSessions}
                />
              </CardAction>
            )}
          </CardHeader>
          <CardContent className="px-0">
            {sessions.map((session, i) => (
              <div key={session.id}>
                {i > 0 && <Separator />}
                <div className="flex items-center justify-between px-6 py-3">
                  <div className="flex items-center gap-3">
                    <Monitor className="text-muted-foreground size-5 shrink-0" aria-hidden />
                    <div>
                      <div className="flex items-center gap-2 text-sm font-medium">
                        {describeUserAgent(session.userAgent)}
                        {session.isCurrent && <Badge variant="secondary">This device</Badge>}
                      </div>
                      {session.ipAddress && <p className="text-muted-foreground text-xs">{session.ipAddress}</p>}
                      <p className="text-muted-foreground text-xs">
                        Last active {dateFormatter.format(session.updatedAt)}
                      </p>
                    </div>
                  </div>
                  {session.isCurrent ? (
                    <ConfirmDialog
                      trigger={
                        <Button variant="destructive" size="sm">
                          <LogOut aria-hidden />
                          Sign out
                        </Button>
                      }
                      title="Sign out of this device?"
                      description="You'll be redirected to the sign-in page."
                      confirmLabel="Sign out"
                      pendingLabel="Signing out…"
                      onConfirm={signOut}
                    />
                  ) : (
                    <ConfirmDialog
                      trigger={
                        <Button variant="destructive" size="sm">
                          <LogOut aria-hidden />
                          Sign out
                        </Button>
                      }
                      title="Sign out this device?"
                      confirmLabel="Sign out"
                      pendingLabel="Signing out…"
                      successMessage="Device signed out."
                      onConfirm={revokeSession.bind(null, session.id)}
                    />
                  )}
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
