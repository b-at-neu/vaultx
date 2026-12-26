import Link from 'next/link';

import { AccountDialog } from '@/app/(app)/accounts/account-dialog';
import { CardDialog } from '@/app/(app)/accounts/card-dialog';
import { accounts, balances, cards } from '@/app/(app)/accounts/mock-data';
import { ArrowLeftRight, ArrowRight, CreditCard, Landmark, List, Pencil, Plus, SlidersHorizontal } from 'lucide-react';

import { DEFAULT_CURRENCY, Money } from '@/lib/money';
import { cn } from '@/lib/utils';

import { EmptyState } from '@/components/features/empty-state';
import { StatCard } from '@/components/features/stat-card';
import { PageHeader } from '@/components/layouts/page-header';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';

const tileGrid = 'grid gap-4 sm:grid-cols-2 lg:grid-cols-4';
const tile = 'gap-3 px-5 py-4';
const tileName = 'truncate text-left font-semibold underline-offset-4 hover:underline';

const formatDate = (date: Date) =>
  date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: date.getUTCFullYear() === new Date().getUTCFullYear() ? undefined : 'numeric',
    timeZone: 'UTC',
  });

export default function AccountsPage() {
  const mainCurrency = balances.netWorth.some(({ currency }) => currency === DEFAULT_CURRENCY)
    ? DEFAULT_CURRENCY
    : (balances.netWorth[0]?.currency ?? DEFAULT_CURRENCY);

  const inAccounts = new Map<string, number>();
  for (const { currency, balance } of balances.accounts)
    inAccounts.set(currency, (inAccounts.get(currency) ?? 0) + balance);
  const owed = new Map<string, number>();
  for (const card of balances.cards) owed.set(card.currency, (owed.get(card.currency) ?? 0) + card.owed);
  const netWorth = new Map(balances.netWorth.map(({ currency, amount }) => [currency, amount]));

  const balanceById = new Map(balances.accounts.map(({ id, balance }) => [id, balance]));
  const owedById = new Map(balances.cards.map((card) => [card.id, card.owed]));

  const otherCurrencies = (totals: Map<string, number>) =>
    [...totals]
      .filter(([currency]) => currency !== mainCurrency)
      .map(([currency, amount]) => (
        <span key={currency}>
          plus <Money amount={amount} currency={currency} /> in {currency}
        </span>
      ));
  const subline = (parts: React.ReactNode[]) =>
    parts.length > 0 ? <div className="flex flex-wrap gap-x-2">{parts}</div> : undefined;

  const creditCardCount = balances.cards.length;
  const totalOwed = owed.get(mainCurrency) ?? 0;

  return (
    <>
      <PageHeader
        title="Accounts and cards"
        description="Where your money sits, and what you owe on cards"
        actions={
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" disabled>
              <ArrowLeftRight aria-hidden />
              Move money
            </Button>
            <CardDialog
              accounts={accounts}
              trigger={
                <Button variant="outline">
                  <CreditCard aria-hidden />
                  Add card
                </Button>
              }
            />
            <AccountDialog
              trigger={
                <Button>
                  <Plus aria-hidden />
                  Add account
                </Button>
              }
            />
          </div>
        }
      />

      <p className="text-muted-foreground -mt-2 mb-6 text-sm">
        Sample data. Accounts and cards you add are saved, but don&apos;t show here yet.
      </p>

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard
          label="In accounts"
          value={<Money amount={inAccounts.get(mainCurrency) ?? 0} currency={mainCurrency} />}
          subline={subline(otherCurrencies(inAccounts))}
        />
        <StatCard
          label="Owed on credit cards"
          value={
            <span className={cn(totalOwed > 0 && 'text-destructive')}>
              <Money amount={totalOwed} currency={mainCurrency} />
            </span>
          }
          subline={subline([
            <span key="count">{`${creditCardCount} credit ${creditCardCount === 1 ? 'card' : 'cards'}`}</span>,
            ...otherCurrencies(new Map([...owed].filter(([, amount]) => amount !== 0))),
          ])}
        />
        <StatCard
          label="Net worth"
          value={
            <span className="text-primary">
              <Money amount={netWorth.get(mainCurrency) ?? 0} currency={mainCurrency} />
            </span>
          }
          subline={subline(otherCurrencies(netWorth))}
        />
      </div>

      <h2 className="mt-8 mb-3 font-semibold">Accounts</h2>
      {accounts.length === 0 ? (
        <EmptyState
          icon={Landmark}
          title="No accounts yet"
          description="Add the places your money sits, such as checking or savings."
          action={<AccountDialog trigger={<Button>Add account</Button>} />}
        />
      ) : (
        <div className={tileGrid}>
          {accounts.map((account) => {
            const balance = balanceById.get(account.id) ?? 0;
            const drawing = cards.filter((card) => card.account?.id === account.id).map(({ name }) => name);
            const updated = account.lastActivity ? `updated ${formatDate(account.lastActivity)}` : 'No activity yet';

            return (
              <Card key={account.id} className={tile}>
                <div className="flex items-start justify-between gap-2">
                  <AccountDialog
                    account={account}
                    trigger={
                      <button type="button" className={tileName} aria-label={`Edit ${account.name}`}>
                        {account.name}
                      </button>
                    }
                  />
                  <Badge variant="secondary">{account.currency}</Badge>
                </div>
                <div className={cn('text-2xl font-semibold', balance < 0 && 'text-destructive')}>
                  <Money amount={balance} currency={account.currency} />
                </div>
                <p className="text-muted-foreground text-xs">
                  {drawing.length > 0
                    ? `${drawing.join(', ')} ${drawing.length === 1 ? 'draws' : 'draw'} from this · ${updated}`
                    : updated}
                </p>
                <div className="mt-auto flex flex-wrap gap-1 border-t pt-3">
                  <Button asChild variant="ghost" size="sm">
                    <Link href={`/transactions?month=all&account=${account.id}`}>
                      <List aria-hidden />
                      Activity
                    </Link>
                  </Button>
                  <Button variant="ghost" size="sm" disabled>
                    <SlidersHorizontal aria-hidden />
                    Fix balance
                  </Button>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      <h2 className="mt-8 mb-3 font-semibold">Cards</h2>
      {cards.length === 0 ? (
        <EmptyState
          icon={CreditCard}
          title="No cards yet"
          description="Add the credit and debit cards you pay with."
          action={<CardDialog accounts={accounts} trigger={<Button>Add card</Button>} />}
        />
      ) : (
        <div className={tileGrid}>
          {cards.map((card) => {
            const cardOwed = owedById.get(card.id) ?? 0;

            return (
              <Card key={card.id} className={tile}>
                <div className="flex items-start justify-between gap-2">
                  <CardDialog
                    accounts={accounts}
                    card={card}
                    trigger={
                      <button type="button" className={tileName} aria-label={`Edit ${card.name}`}>
                        {card.name}
                      </button>
                    }
                  />
                  <Badge variant="secondary">{card.type === 'CREDIT' ? 'Credit' : 'Debit'}</Badge>
                </div>
                {card.type === 'CREDIT' ? (
                  <>
                    <div className={cn('text-2xl font-semibold', cardOwed > 0 && 'text-destructive')}>
                      <Money amount={Math.abs(cardOwed)} currency={card.currency} />{' '}
                      {cardOwed < 0 ? 'in credit' : 'owed'}
                    </div>
                    <p className="text-muted-foreground text-xs">
                      {`${card.currency} · ${card.lastActivity ? `updated ${formatDate(card.lastActivity)}` : 'No activity yet'}`}
                    </p>
                  </>
                ) : (
                  <>
                    <div className="text-muted-foreground text-2xl font-semibold">
                      {card.account ? `Uses ${card.account.name}` : 'No account linked'}
                    </div>
                    <p className="text-muted-foreground text-xs">
                      {`${card.currency} · ${card.account ? `purchases come out of ${card.account.name}` : 'edit this card to choose an account'}`}
                    </p>
                  </>
                )}
                <div className="mt-auto flex flex-wrap gap-1 border-t pt-3">
                  <Button asChild variant="ghost" size="sm">
                    <Link href={`/transactions?month=all&account=${card.id}`}>
                      <List aria-hidden />
                      Activity
                    </Link>
                  </Button>
                  {card.type === 'CREDIT' ? (
                    <Button variant="ghost" size="sm" disabled>
                      <ArrowRight aria-hidden />
                      Pay off
                    </Button>
                  ) : (
                    <CardDialog
                      accounts={accounts}
                      card={card}
                      trigger={
                        <Button variant="ghost" size="sm">
                          <Pencil aria-hidden />
                          Edit
                        </Button>
                      }
                    />
                  )}
                </div>
              </Card>
            );
          })}
        </div>
      )}

      <p className="text-muted-foreground mt-6 text-sm">
        “Fix balance” adds an adjustment with a note, for a starting balance, a missed fee or cash you took out.
      </p>
    </>
  );
}
