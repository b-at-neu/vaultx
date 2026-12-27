import { listAllBudgets } from '@/prisma/data/budget';
import { listDueRecurringPayments } from '@/prisma/data/recurring-payment';
import { createBudgetCycle } from '@/prisma/services/budget';
import { createDuePayments } from '@/prisma/services/recurring-payment';

import { checkCronAuthorization } from '@/lib/cron';

export async function GET(request: Request) {
  if (!checkCronAuthorization(request.headers)) return Response.json({ error: 'Unauthorized' }, { status: 401 });

  const [recurringPayments, budgets] = await Promise.all([listDueRecurringPayments(), listAllBudgets()]);
  const jobs = [
    ...recurringPayments.map(({ id }) => ({ name: `repeating payment ${id}`, run: () => createDuePayments(id) })),
    ...budgets.map(({ id }) => ({ name: `budget ${id}`, run: () => createBudgetCycle(id) })),
  ];

  // Errors are collected so one failing record doesn't stop the others.
  const errors: Error[] = [];
  for (const { name, run } of jobs)
    try {
      await run();
    } catch (cause) {
      errors.push(new Error(`Failed: ${name}`, { cause }));
    }
  if (errors.length) throw new AggregateError(errors, errors.map(({ message }) => message).join(', '));

  return Response.json({ ok: true });
}
