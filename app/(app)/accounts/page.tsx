import Link from 'next/link';

import { AccountDialog } from '@/app/(app)/accounts/account-dialog';
import { CardDialog } from '@/app/(app)/accounts/card-dialog';
import { ArrowLeftRight, ArrowRight, CreditCard, Landmark, List, Pencil, Plus, SlidersHorizontal } from 'lucide-react';

import { listAccounts } from '@/prisma/data/account';
import { getBalances } from '@/prisma/data/balances';
import { listCards } from '@/prisma/data/card';
import { requireUser } from '@/prisma/data/session';
import { getTransactionOptions } from '@/prisma/data/transaction';

import { DEFAULT_CURRENCY, Money, totalByCurrency } from '@/lib/money';
import { cn } from '@/lib/utils';

import { EmptyState } from '@/components/features/empty-state';
import { FormattedDate } from '@/components/features/formatted-date';
import { StatCard } from '@/components/features/stat-card';
import { TransactionDialog } from '@/components/features/transaction-dialog';
import { PageHeader } from '@/components/layouts/page-header';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';

const tileGrid = 'grid gap-4 sm:grid-cols-2 lg:grid-cols-4';

export default async function AccountsPage() {
  const user = await requireUser();
  const transactionOptions = getTransactionOptions(user.id);
  const [accounts, cards, balances] = await Promise.all([
    listAccounts(user.id),
    listCards(user.id),
    getBalances(user.id),
  ]);

  const mainCurrency = balances.netWorth.some(({ currency }) => currency === DEFAULT_CURRENCY)
    ? DEFAULT_CURRENCY
    : (balances.netWorth[0]?.currency ?? DEFAULT_CURRENCY);

  const inAccounts = totalByCurrency(balances.accounts.map(({ currency, balance }) => ({ currency, amount: balance })));
  const owed = totalByCurrency(balances.cards.map(({ currency, owed }) => ({ currency, amount: owed })));

  const balanceById = new Map(balances.accounts.map(({ id, balance }) => [id, balance]));
  const owedById = new Map(balances.cards.map((card) => [card.id, card.owed]));

  const inMainCurrency = (totals: typeof balances.netWorth) =>
    totals.find(({ currency }) => currency === mainCurrency)?.amount ?? 0;
  const otherCurrencies = (totals: typeof balances.netWorth) =>
    totals
      .filter(({ currency }) => currency !== mainCurrency)
      .map(({ currency, amount }) => (
        <span key={currency}>
          plus <Money amount={amount} currency={currency} /> in {currency}
        </span>
      ));
  const subline = (parts: React.ReactNode[]) =>
    parts.length > 0 ? <div className="flex flex-wrap gap-x-2">{parts}</div> : undefined;

  const creditCardCount = balances.cards.length;
  const totalOwed = inMainCurrency(owed);

  return (
    <>
      <PageHeader
        title="Accounts and cards"
        description="Where your money sits, and what you owe on cards"
        actions={
          <>
            <TransactionDialog
              options={transactionOptions}
              title="Move money"
              start={{ type: 'TRANSFER', description: 'Transfer' }}
              trigger={
                <Button variant="outline">
                  <ArrowLeftRight aria-hidden />
                  Move money
                </Button>
              }
            />
            <CardDialog
              accounts={accounts}
              trigger={
                <Button variant="outline">
                  <Plus aria-hidden />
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
          </>
        }
      />

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard
          label="In accounts"
          value={<Money amount={inMainCurrency(inAccounts)} currency={mainCurrency} />}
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
            ...otherCurrencies(owed.filter(({ amount }) => amount !== 0)),
          ])}
        />
        <StatCard
          label="Net worth"
          value={
            <span className="text-primary">
              <Money amount={inMainCurrency(balances.netWorth)} currency={mainCurrency} />
            </span>
          }
          subline={subline(otherCurrencies(balances.netWorth))}
        />
      </div>

      <section className="grid gap-3">
        <h2 className="font-semibold">Accounts</h2>
        {accounts.length === 0 ? (
          <EmptyState
            icon={Landmark}
            title="No accounts yet"
            description="Add the places your money sits, such as checking or savings."
            action={
              <AccountDialog
                trigger={
                  <Button variant="outline">
                    <Plus aria-hidden />
                    Add account
                  </Button>
                }
              />
            }
          />
        ) : (
          <div className={tileGrid}>
            {accounts.map((account) => {
              const balance = balanceById.get(account.id) ?? 0;
              const drawing = cards.filter((card) => card.account?.id === account.id).map(({ name }) => name);
              const updated = account.lastActivity ? (
                <>
                  updated <FormattedDate date={account.lastActivity} variant="short" />
                </>
              ) : (
                'No activity yet'
              );

              return (
                <Card key={account.id}>
                  <div className="flex items-center gap-2">
                    <h3 className="min-w-0 flex-1 truncate font-semibold">{account.name}</h3>
                    <Badge variant="secondary">{account.currency}</Badge>
                    <AccountDialog
                      account={account}
                      trigger={
                        <Button variant="ghost" size="icon-sm" aria-label={`Edit ${account.name}`}>
                          <Pencil aria-hidden />
                        </Button>
                      }
                    />
                  </div>
                  <div className={cn('text-2xl font-semibold', balance < 0 && 'text-destructive')}>
                    <Money amount={balance} currency={account.currency} />
                  </div>
                  <p className="text-muted-foreground text-xs">
                    {drawing.length > 0 &&
                      `${drawing.join(', ')} ${drawing.length === 1 ? 'draws' : 'draw'} from this · `}
                    {updated}
                  </p>
                  <div className="mt-auto flex flex-wrap gap-1 border-t pt-3">
                    <Button asChild variant="outline" size="sm">
                      <Link href={`/transactions?month=all&account=${account.id}`}>
                        <List aria-hidden />
                        Activity
                      </Link>
                    </Button>
                    <TransactionDialog
                      options={transactionOptions}
                      title={`Fix balance of ${account.name}`}
                      start={{
                        type: 'ADJUSTMENT',
                        description: 'Balance fix',
                        accountId: account.id,
                        currency: account.currency,
                        balance,
                      }}
                      trigger={
                        <Button variant="outline" size="sm">
                          <SlidersHorizontal aria-hidden />
                          Fix balance
                        </Button>
                      }
                    />
                  </div>
                </Card>
              );
            })}
          </div>
        )}
      </section>

      <section className="grid gap-3">
        <h2 className="font-semibold">Cards</h2>
        {cards.length === 0 ? (
          <EmptyState
            icon={CreditCard}
            title="No cards yet"
            description="Add the credit and debit cards you pay with."
            action={
              <CardDialog
                accounts={accounts}
                trigger={
                  <Button variant="outline">
                    <Plus aria-hidden />
                    Add card
                  </Button>
                }
              />
            }
          />
        ) : (
          <div className={tileGrid}>
            {cards.map((card) => {
              const cardOwed = owedById.get(card.id) ?? 0;

              return (
                <Card key={card.id}>
                  <div className="flex items-center gap-2">
                    <h3 className="min-w-0 flex-1 truncate font-semibold">{card.name}</h3>
                    <Badge variant="secondary">{card.type === 'CREDIT' ? 'Credit' : 'Debit'}</Badge>
                    <CardDialog
                      accounts={accounts}
                      card={card}
                      trigger={
                        <Button variant="ghost" size="icon-sm" aria-label={`Edit ${card.name}`}>
                          <Pencil aria-hidden />
                        </Button>
                      }
                    />
                  </div>
                  {card.type === 'CREDIT' ? (
                    <>
                      <div className={cn('text-2xl font-semibold', cardOwed > 0 && 'text-destructive')}>
                        <Money amount={Math.abs(cardOwed)} currency={card.currency} />{' '}
                        {cardOwed < 0 ? 'in credit' : 'owed'}
                      </div>
                      <p className="text-muted-foreground text-xs">
                        {card.currency} ·{' '}
                        {card.lastActivity ? (
                          <>
                            updated <FormattedDate date={card.lastActivity} variant="short" />
                          </>
                        ) : (
                          'No activity yet'
                        )}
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
                    <Button asChild variant="outline" size="sm">
                      <Link href={`/transactions?month=all&account=${card.id}`}>
                        <List aria-hidden />
                        Activity
                      </Link>
                    </Button>
                    {card.type === 'CREDIT' && (
                      <TransactionDialog
                        options={transactionOptions}
                        title="Pay off card"
                        start={{
                          type: 'TRANSFER',
                          description: 'Card payment',
                          cardId: card.id,
                          currency: card.currency,
                          ...(cardOwed > 0 && { amount: cardOwed }),
                        }}
                        trigger={
                          <Button variant="outline" size="sm">
                            <ArrowRight aria-hidden />
                            Pay off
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
      </section>

      <p className="text-muted-foreground text-sm">
        “Fix balance” adds an adjustment with a note, for a starting balance, a missed fee or cash you took out.
      </p>
    </>
  );
}
