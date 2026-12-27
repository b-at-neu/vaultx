import { ProfileEmailForm, ProfileNameForm, SignOutButton } from '@/app/(app)/profile/profile-forms';
import { LogOut, Monitor } from 'lucide-react';

import { listMySessions, requireUser } from '@/prisma/data/session';
import { revokeOtherSessions, revokeSession } from '@/prisma/services/user';

import { describeUserAgent } from '@/lib/user-agent';

import { ConfirmDialog } from '@/components/features/confirm-dialog';
import { SectionCard } from '@/components/features/section-card';
import { PageHeader } from '@/components/layouts/page-header';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';

export default async function ProfilePage() {
  const dateFormatter = new Intl.DateTimeFormat('en-US', { dateStyle: 'medium', timeStyle: 'short' });
  const [user, sessions] = await Promise.all([requireUser(), listMySessions()]);

  return (
    <>
      <PageHeader
        title="Profile and sign-in"
        description="Manage your name, email and the devices you're signed in on."
      />
      <div className="grid gap-4 md:grid-cols-2">
        <SectionCard title="Profile" description="Your name as it appears across VaultX.">
          <ProfileNameForm name={user.name} />
        </SectionCard>

        <SectionCard title="Sign-in" description="How you sign in to VaultX.">
          <ProfileEmailForm email={user.email} />
          <Separator />
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium">Password</span>
            <span className="text-muted-foreground text-sm">Enabled</span>
          </div>
        </SectionCard>
      </div>

      <SectionCard
        title="Devices"
        description="You're signed in on these devices."
        action={
          sessions.length > 1 && (
            <ConfirmDialog
              trigger={
                <Button variant="destructive" size="sm">
                  <LogOut aria-hidden />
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
          )
        }
      >
        <ul className="divide-y border-t">
          {sessions.map((session) => (
            <li key={session.id} className="flex items-center justify-between gap-3 py-3">
              <div className="flex min-w-0 items-center gap-3">
                <Monitor className="text-muted-foreground size-5 shrink-0" aria-hidden />
                <div className="wrap-anywhere">
                  <div className="flex flex-wrap items-center gap-2 text-sm font-medium">
                    {describeUserAgent(session.userAgent)}
                    {session.isCurrent && <Badge variant="secondary">This device</Badge>}
                  </div>
                  {session.ipAddress && <p className="text-muted-foreground text-xs">{session.ipAddress}</p>}
                  <p className="text-muted-foreground text-xs">Last active {dateFormatter.format(session.updatedAt)}</p>
                </div>
              </div>
              {session.isCurrent ? (
                <SignOutButton />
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
            </li>
          ))}
        </ul>
      </SectionCard>
    </>
  );
}
