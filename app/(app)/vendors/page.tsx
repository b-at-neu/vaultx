import { Fragment } from 'react';

import { VendorDialog } from '@/app/(app)/vendors/vendor-dialog';
import { Pencil, Plus, Store } from 'lucide-react';

import { requireUser } from '@/prisma/data/session';
import { listVendors } from '@/prisma/data/vendor';

import { Money } from '@/lib/money';

import { EmptyState } from '@/components/features/empty-state';
import { PageHeader } from '@/components/layouts/page-header';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';

export default async function VendorsPage() {
  const user = await requireUser();
  const vendors = await listVendors(user.id);

  const addVendor = (
    <VendorDialog
      trigger={
        <Button>
          <Plus aria-hidden />
          Add vendor
        </Button>
      }
    />
  );

  return (
    <>
      <PageHeader
        title="Vendors"
        description="Who you pay and who pays you. Match patterns catch messy bank descriptions."
        actions={addVendor}
      />

      {vendors.length === 0 ? (
        <EmptyState
          icon={Store}
          title="No vendors yet"
          description="Add the shops and companies you pay, or that pay you."
          action={addVendor}
        />
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {vendors.map(({ id, name, matchPatterns, spent, transactionCount }) => (
              <Card key={id} className="gap-3 px-5 py-4">
                <div className="flex items-start gap-3">
                  <div
                    className="bg-accent text-accent-foreground flex size-10 shrink-0 items-center justify-center rounded-md font-semibold"
                    aria-hidden
                  >
                    {name.charAt(0).toUpperCase()}
                  </div>
                  <div className="min-w-0 flex-1">
                    <h2 className="truncate font-semibold">{name}</h2>
                    <p className="text-muted-foreground text-xs">
                      {transactionCount === 0 ? (
                        'No spending this year'
                      ) : (
                        <>
                          {`${transactionCount} ${transactionCount === 1 ? 'transaction' : 'transactions'} · `}
                          {spent.map(({ currency, amount }, index) => (
                            <Fragment key={currency}>
                              {index > 0 && ' and '}
                              <Money amount={amount} currency={currency} />
                            </Fragment>
                          ))}
                          {' this year'}
                        </>
                      )}
                    </p>
                  </div>
                  <VendorDialog
                    vendor={{ id, name, matchPatterns }}
                    trigger={
                      <Button variant="ghost" size="icon" aria-label={`Edit ${name}`}>
                        <Pencil aria-hidden />
                      </Button>
                    }
                  />
                </div>
                {matchPatterns.length === 0 ? (
                  <p className="text-muted-foreground text-sm">No patterns yet</p>
                ) : (
                  <div className="flex flex-col gap-2">
                    <p className="text-muted-foreground text-xs font-medium uppercase">
                      Matches descriptions containing
                    </p>
                    <div className="flex flex-wrap gap-1">
                      {matchPatterns.map((pattern) => (
                        <Badge key={pattern} variant="outline" className="font-mono break-all whitespace-normal">
                          {pattern}
                        </Badge>
                      ))}
                    </div>
                  </div>
                )}
              </Card>
            ))}
          </div>
          <p className="text-muted-foreground mt-6 text-sm">
            Patterns ignore upper and lower case. Example: “AMZN MKTP” matches “AMZN MKTP US*2K4AB1C2”.
          </p>
        </>
      )}
    </>
  );
}
