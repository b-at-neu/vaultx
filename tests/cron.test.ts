import { GET } from '@/app/api/cron/daily/route';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const m = vi.hoisted(() => ({
  listDueRecurringPayments: vi.fn(async () => [] as { id: string }[]),
  listAllBudgets: vi.fn(async () => [] as { id: string }[]),
  createDuePayments: vi.fn(),
  createBudgetCycle: vi.fn(),
}));
vi.mock('@/prisma/data/recurring-payment', () => ({ listDueRecurringPayments: m.listDueRecurringPayments }));
vi.mock('@/prisma/data/budget', () => ({ listAllBudgets: m.listAllBudgets }));
vi.mock('@/prisma/services/recurring-payment', () => ({ createDuePayments: m.createDuePayments }));
vi.mock('@/prisma/services/budget', () => ({ createBudgetCycle: m.createBudgetCycle }));

const request = (authorization?: string) =>
  new Request('http://localhost/api/cron/daily', { headers: authorization ? { authorization } : {} });

describe('GET /api/cron/daily', () => {
  beforeEach(() => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it('rejects when the secret is not configured', async () => {
    vi.stubEnv('CRON_SECRET', '');

    const response = await GET(request('Bearer '));

    expect(response.status).toBe(401);
  });

  it('rejects a missing header', async () => {
    vi.stubEnv('CRON_SECRET', 'secret');

    expect((await GET(request())).status).toBe(401);
  });

  it('rejects a wrong secret, including one of a different length', async () => {
    vi.stubEnv('CRON_SECRET', 'secret');

    expect((await GET(request('Bearer secrex'))).status).toBe(401);
    expect((await GET(request('Bearer much-longer-secret'))).status).toBe(401);
  });

  it('rejects a bare secret or wrong prefix case', async () => {
    vi.stubEnv('CRON_SECRET', 'secret');

    expect((await GET(request('secret'))).status).toBe(401);
    expect((await GET(request('bearer secret'))).status).toBe(401);
  });

  it('accepts the correct header', async () => {
    vi.stubEnv('CRON_SECRET', 'secret');

    const response = await GET(request('Bearer secret'));

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ ok: true });
  });

  it('handles the other records when one fails, then throws', async () => {
    vi.stubEnv('CRON_SECRET', 'secret');
    m.listDueRecurringPayments.mockResolvedValueOnce([{ id: 'r1' }, { id: 'r2' }]);
    m.listAllBudgets.mockResolvedValueOnce([{ id: 'b1' }]);
    m.createDuePayments.mockRejectedValueOnce(new Error('boom'));

    await expect(GET(request('Bearer secret'))).rejects.toThrow('Failed: repeating payment r1');

    expect(m.createDuePayments).toHaveBeenCalledWith('r2');
    expect(m.createBudgetCycle).toHaveBeenCalledWith('b1');
  });
});
