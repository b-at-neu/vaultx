import Link from 'next/link';

import { LinkRequestBanner } from '@/app/(app)/people/link-request-banner';
import { PaybackDialog } from '@/app/(app)/people/payback-dialog';
import { PersonDialog } from '@/app/(app)/people/person-dialog';
import { PersonLedger } from '@/app/(app)/people/person-ledger';
import { ArrowLeft, Pencil, Unlink, UserPlus, Users } from 'lucide-react';

import { listAccounts } from '@/prisma/data/account';
import { getSelfPerson, listLinkRequests, listPeople } from '@/prisma/data/person';
import { requireUser } from '@/prisma/data/session';
import { unlinkPerson } from '@/prisma/services/person';

import { DEFAULT_CURRENCY, Money } from '@/lib/money';
import { cn } from '@/lib/utils';

import { ConfirmDialog } from '@/components/features/confirm-dialog';
import { EmptyState } from '@/components/features/empty-state';
import { PersonAvatar } from '@/components/features/person-avatar';
import { PageHeader } from '@/components/layouts/page-header';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';

export default async function PeoplePage({ searchParams }: { searchParams: Promise<{ person?: string | string[] }> }) {
  const { person: personId } = await searchParams;
  const user = await requireUser();
  const [allPeople, requests, self, accounts] = await Promise.all([
    listPeople(user.id),
    listLinkRequests(user),
    getSelfPerson(user.id),
    listAccounts(user.id),
  ]);

  // The default currency comes first, so it is the headline.
  const people = allPeople.map((person) => ({
    ...person,
    balances: person.balances.toSorted(
      (a, b) => Number(b.currency === DEFAULT_CURRENCY) - Number(a.currency === DEFAULT_CURRENCY),
    ),
    status: person.isLinked
      ? 'Linked'
      : requests.some((request) => request.email.toLowerCase() === person.email)
        ? 'Wants to link'
        : person.email
          ? 'Invite sent'
          : 'Not linked',
  }));

  const chosen = people.find(({ id }) => id === personId);
  const selected = chosen ?? people.at(0);
  const headline = selected?.balances.at(0);

  const addPerson = (
    <PersonDialog
      trigger={
        <Button variant="outline">
          <UserPlus aria-hidden />
          Add person
        </Button>
      }
    />
  );

  return (
    <>
      <PageHeader title="People" description="Who owes whom, across bills and paybacks" actions={addPerson} />
      {requests.map((request) => (
        <LinkRequestBanner
          key={request.id}
          request={request}
          people={people.map(({ id, name, email }) => ({ id, name, email }))}
        />
      ))}
      {!selected ? (
        <EmptyState
          icon={Users}
          title="No people yet"
          description="Add the people you split bills with to see who owes whom."
          action={addPerson}
        />
      ) : (
        <div className="grid items-start gap-4 md:grid-cols-[18rem_1fr]">
          <Card className={cn('py-2', chosen && 'hidden md:flex')}>
            <CardContent className="grid gap-1 px-2">
              {people.map(({ id, name, status, balances }) => (
                <Link
                  key={id}
                  href={`/people?person=${id}`}
                  aria-current={id === selected.id ? 'page' : undefined}
                  className="hover:bg-accent md:aria-[current]:bg-accent flex items-center gap-3 rounded-md p-2"
                >
                  <PersonAvatar name={name} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{name}</p>
                    <p className="text-muted-foreground text-xs">{status}</p>
                  </div>
                  <div className="text-right text-sm">
                    {balances.map(({ currency, amount }) => (
                      <p
                        key={currency}
                        className={amount > 0 ? 'text-green-700 dark:text-green-400' : 'text-red-700 dark:text-red-400'}
                      >
                        <Money amount={amount} currency={currency} showSign />
                      </p>
                    ))}
                    {!balances.length && <p className="text-muted-foreground">Settled</p>}
                  </div>
                </Link>
              ))}
            </CardContent>
          </Card>
          <div className={cn('grid min-w-0 gap-4', !chosen && 'hidden md:grid')}>
            <Button asChild variant="ghost" size="sm" className="justify-self-start md:hidden">
              <Link href="/people">
                <ArrowLeft aria-hidden />
                All people
              </Link>
            </Button>
            <Card>
              <CardContent className="grid gap-4">
                <div className="flex items-start gap-3">
                  <PersonAvatar name={selected.name} className="size-12 text-sm" />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1">
                      <h2 className="truncate text-lg font-semibold">{selected.name}</h2>
                      <PersonDialog
                        key={selected.id}
                        person={{
                          id: selected.id,
                          name: selected.name,
                          email: selected.email,
                          isLinked: selected.isLinked,
                          hasBalance: !!headline,
                        }}
                        trigger={
                          <Button variant="ghost" size="icon-sm" aria-label={`Edit ${selected.name}`}>
                            <Pencil aria-hidden />
                          </Button>
                        }
                      />
                    </div>
                    <p className="text-muted-foreground text-sm break-words">
                      {
                        {
                          Linked: 'Linked to a VaultX account · sees your shared splits',
                          'Wants to link': 'Wants to link with you · answer the request above',
                          'Invite sent': `Link request sent to ${selected.email}`,
                          'Not linked': 'Not linked · only you see this history',
                        }[selected.status]
                      }
                    </p>
                  </div>
                </div>
                {headline ? (
                  <div>
                    <p className="text-muted-foreground text-sm">
                      {headline.amount > 0 ? `${selected.name} owes you` : `You owe ${selected.name}`}
                    </p>
                    <p
                      className={cn(
                        'text-3xl font-semibold',
                        headline.amount > 0 ? 'text-green-700 dark:text-green-400' : 'text-red-700 dark:text-red-400',
                      )}
                    >
                      <Money amount={Math.abs(headline.amount)} currency={headline.currency} />
                    </p>
                    {selected.balances.slice(1).map(({ currency, amount }) => (
                      <p key={currency} className="text-muted-foreground text-sm">
                        {amount > 0 === headline.amount > 0 ? 'plus ' : amount > 0 ? 'owes you ' : 'you owe '}
                        <Money amount={Math.abs(amount)} currency={currency} />
                      </p>
                    ))}
                  </div>
                ) : (
                  <p className="text-muted-foreground text-3xl font-semibold">Settled</p>
                )}
                <div className="flex flex-wrap justify-end gap-2">
                  {selected.isLinked && (
                    <ConfirmDialog
                      trigger={
                        <Button variant="destructive">
                          <Unlink aria-hidden />
                          Unlink
                        </Button>
                      }
                      title={`Unlink ${selected.name}?`}
                      description="You both stop seeing each other's records, including past ones, and your balance only counts what you recorded. To link again, one of you has to send a new request."
                      confirmLabel="Unlink"
                      pendingLabel="Unlinking…"
                      successMessage={`Unlinked from ${selected.name}`}
                      onConfirm={unlinkPerson.bind(null, selected.id)}
                    />
                  )}
                  <PaybackDialog
                    key={selected.id}
                    person={{ id: selected.id, name: selected.name, isLinked: selected.isLinked }}
                    selfId={self.id}
                    balances={selected.balances}
                    accounts={accounts.map(({ id, name, currency }) => ({ id, name, currency }))}
                  />
                </div>
              </CardContent>
            </Card>
            <PersonLedger name={selected.name} history={selected.history} />
          </div>
        </div>
      )}
    </>
  );
}
