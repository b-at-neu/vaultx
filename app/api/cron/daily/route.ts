import { isAuthorizedCronRequest } from '@/lib/cron';

export async function GET(request: Request) {
  if (!isAuthorizedCronRequest(request))
    return Response.json({ error: 'Unauthorized' }, { status: 401 });

  // The repeating-payment and budget-cycle jobs are added in a later ticket.
  return Response.json({ ok: true });
}
