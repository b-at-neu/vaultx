import { CategoryDialog, DeleteCategoryButton } from '@/app/(app)/categories/category-dialog';
import { Pencil, Plus, Tags } from 'lucide-react';

import { listCategories } from '@/prisma/data/category';
import { requireUser } from '@/prisma/data/session';

import { Money } from '@/lib/money';

import { EmptyState } from '@/components/features/empty-state';
import { PageHeader } from '@/components/layouts/page-header';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';

export default async function CategoriesPage() {
  const user = await requireUser();
  const categories = await listCategories(user.id);

  const addButton = (
    <CategoryDialog
      trigger={
        <Button>
          <Plus aria-hidden />
          Add category
        </Button>
      }
    />
  );

  return (
    <>
      <PageHeader
        title="Categories"
        description="Started from the default set. Rename, add or remove freely; a split can have several."
        actions={addButton}
      />
      {categories.length ? (
        <>
          <Card className="py-2">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead className="hidden md:table-cell">Description</TableHead>
                  <TableHead>This month</TableHead>
                  <TableHead className="hidden md:table-cell">Budget</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {categories.map(({ id, name, description, budgets, spent, income, splitCount }) => {
                  const amounts = [
                    ...spent.map((total) => ({ ...total, showSign: false })),
                    ...income.map((total) => ({ ...total, showSign: true })),
                  ];
                  const budgetBadges = budgets.length ? (
                    <div className="flex flex-wrap gap-1">
                      {budgets.map((budget) => (
                        <Badge key={budget.id} variant="secondary">
                          <Money amount={budget.amount} currency={budget.currency} /> / {budget.period.toLowerCase()}
                        </Badge>
                      ))}
                    </div>
                  ) : (
                    <span className="text-muted-foreground">No budget</span>
                  );

                  return (
                    <TableRow key={id}>
                      <TableCell className="wrap-anywhere whitespace-normal">
                        <p className="font-medium">{name}</p>
                        <div className="mt-1 flex flex-col gap-1 md:hidden">
                          {description && <p className="text-muted-foreground text-xs">{description}</p>}
                          {budgetBadges}
                        </div>
                      </TableCell>
                      <TableCell className="text-muted-foreground hidden wrap-anywhere whitespace-normal md:table-cell">
                        {description}
                      </TableCell>
                      <TableCell>
                        {amounts.length
                          ? amounts.map(({ currency, amount, showSign }, index) => (
                              <p key={`${showSign}-${currency}`}>
                                <Money amount={amount} currency={currency} showSign={showSign} />
                                {index === amounts.length - 1 && (
                                  <span className="text-muted-foreground">
                                    {' '}
                                    · {splitCount} {splitCount === 1 ? 'split' : 'splits'}
                                  </span>
                                )}
                              </p>
                            ))
                          : '—'}
                      </TableCell>
                      <TableCell className="hidden md:table-cell">{budgetBadges}</TableCell>
                      <TableCell className="text-right">
                        <CategoryDialog
                          category={{ id, name, description }}
                          trigger={
                            <Button variant="ghost" size="icon-sm" aria-label={`Edit ${name}`}>
                              <Pencil aria-hidden />
                            </Button>
                          }
                        />
                        <DeleteCategoryButton category={{ id, name, hasBudgets: budgets.length > 0 }} />
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </Card>
          <p className="text-muted-foreground mt-4 text-sm">
            Deleting hides a category from pickers. Past transactions keep showing it.
          </p>
        </>
      ) : (
        <EmptyState
          icon={Tags}
          title="No categories yet"
          description="Add categories to see where your money goes."
          action={addButton}
        />
      )}
    </>
  );
}
