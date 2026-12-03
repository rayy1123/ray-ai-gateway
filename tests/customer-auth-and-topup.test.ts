import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { hashPassword, signAuthSession } from '@/lib/crypto';
import { ADMIN_SESSION_COOKIE } from '@/lib/admin-auth';

const mockFrom = vi.fn();
const mockRpc = vi.fn();

vi.mock('@/lib/supabase', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/supabase')>();
  return {
    ...actual,
    getSupabaseAdmin: () => ({
      from: mockFrom,
      rpc: mockRpc,
    }),
  };
});

import { POST as authLoginPost } from '@/app/api/auth/login/route';
import { POST as authRegisterPost } from '@/app/api/auth/register/route';
import { POST as customerTopupPost } from '@/app/api/customer/topups/route';
import { POST as customerKeyPost } from '@/app/api/customer/keys/route';
import { PATCH as adminTopupPatch } from '@/app/api/admin/topups/[id]/route';

describe('unified auth, customer portal, and QRIS topup flow', () => {
  const originalEnv = { ...process.env };
  const secret = 'session-secret-0123456789abcdef';

  beforeEach(() => {
    process.env.ADMIN_EMAIL = 'admin@rayai.id';
    process.env.ADMIN_PASSWORD = 'admin-secret-password';
    process.env.ADMIN_SESSION_SECRET = secret;
    mockFrom.mockReset();
    mockRpc.mockReset();
  });

  afterEach(() => {
    process.env = { ...originalEnv };
  });

  it('routes admin vs customer cleanly on /api/auth/login without leaking role hints', async () => {
    const adminRes = await authLoginPost(
      new Request('https://ray.example.com/api/auth/login', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ email: 'admin@rayai.id', password: 'admin-secret-password' }),
      })
    );
    expect(adminRes.status).toBe(200);
    expect(await adminRes.json()).toEqual({ ok: true, redirectTo: '/admin' });

    const customerHash = await hashPassword('Customer123!');
    mockFrom.mockImplementation(() => ({
      select: () => ({
        eq: () => ({
          maybeSingle: async () => ({
            data: {
              id: 'cust-1',
              name: 'Andi',
              email: 'andi@example.com',
              password_hash: customerHash,
              balance_idr: 50000,
            },
            error: null,
          }),
        }),
      }),
    }));

    const custRes = await authLoginPost(
      new Request('https://ray.example.com/api/auth/login', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ email: 'andi@example.com', password: 'Customer123!' }),
      })
    );
    expect(custRes.status).toBe(200);
    expect(await custRes.json()).toEqual({ ok: true, redirectTo: '/dashboard' });

    const badRes = await authLoginPost(
      new Request('https://ray.example.com/api/auth/login', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ email: 'admin@rayai.id', password: 'wrong' }),
      })
    );
    expect(badRes.status).toBe(401);
    const badJson = await badRes.json();
    expect(JSON.stringify(badJson).toLowerCase()).not.toContain('admin');
  });

  it('registers a new customer and blocks using ADMIN_EMAIL', async () => {
    const conflictRes = await authRegisterPost(
      new Request('https://ray.example.com/api/auth/register', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          name: 'Hacker',
          email: 'admin@rayai.id',
          password: 'Password123!',
        }),
      })
    );
    expect(conflictRes.status).toBe(409);

    mockFrom.mockImplementation(() => ({
      select: () => ({
        eq: () => ({
          maybeSingle: async () => ({ data: null, error: null }),
        }),
      }),
      insert: () => ({
        select: () => ({
          single: async () => ({
            data: { id: 'cust-new', name: 'Siti', email: 'siti@example.com', balance_idr: 0 },
            error: null,
          }),
        }),
      }),
    }));

    const okRes = await authRegisterPost(
      new Request('https://ray.example.com/api/auth/register', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          name: 'Siti',
          email: 'siti@example.com',
          password: 'Password123!',
        }),
      })
    );
    expect(okRes.status).toBe(201);
    expect(await okRes.json()).toEqual({ ok: true, redirectTo: '/dashboard' });
    expect(okRes.headers.get('set-cookie')).toContain(`${ADMIN_SESSION_COOKIE}=`);
  });

  it('allows customer to submit QRIS topup order and create ray- key, and admin to approve', async () => {
    const custToken = await signAuthSession(
      { role: 'customer', customerId: 'cust-1', email: 'andi@example.com', name: 'Andi' },
      secret,
      3600
    );
    const custCookie = `${ADMIN_SESSION_COOKIE}=${custToken}`;

    mockFrom.mockImplementation((table: string) => {
      if (table === 'topup_orders') {
        return {
          insert: (payload: Record<string, unknown>) => ({
            select: () => ({
              single: async () => ({
                data: { id: 'ord-1', ...payload, status: 'pending' },
                error: null,
              }),
            }),
          }),
        };
      }
      return {
        insert: (payload: Record<string, unknown>) => ({
          select: () => ({
            single: async () => ({
              data: { id: 'key-c1', ...payload, used_requests: 0, used_total_tokens: 0 },
              error: null,
            }),
          }),
        }),
      };
    });

    const topupRes = await customerTopupPost(
      new Request('https://ray.example.com/api/customer/topups', {
        method: 'POST',
        headers: { cookie: custCookie, 'content-type': 'application/json' },
        body: JSON.stringify({
          packageName: 'Paket Pro',
          amountIdr: 50000,
          senderName: 'Andi BCA',
        }),
      })
    );
    expect(topupRes.status).toBe(201);

    const keyRes = await customerKeyPost(
      new Request('https://ray.example.com/api/customer/keys', {
        method: 'POST',
        headers: { cookie: custCookie, 'content-type': 'application/json' },
        body: JSON.stringify({ name: 'Laptop OpenCode' }),
      })
    );
    expect(keyRes.status).toBe(201);
    const keyJson = await keyRes.json();
    expect(keyJson.rawKey).toMatch(/^ray-/);

    const adminToken = await signAuthSession({ role: 'admin' }, secret, 3600);
    const adminCookie = `${ADMIN_SESSION_COOKIE}=${adminToken}`;
    mockRpc.mockResolvedValue({
      data: [{ id: 'ord-1', status: 'approved', amount_idr: 50000 }],
      error: null,
    });

    const approveRes = await adminTopupPatch(
      new Request('https://ray.example.com/api/admin/topups/ord-1', {
        method: 'PATCH',
        headers: { cookie: adminCookie, 'content-type': 'application/json' },
        body: JSON.stringify({ action: 'approve', adminNote: 'QRIS masuk' }),
      }),
      { params: Promise.resolve({ id: 'ord-1' }) }
    );
    expect(approveRes.status).toBe(200);
    expect(mockRpc).toHaveBeenCalledWith('approve_topup_order', {
      p_order_id: 'ord-1',
      p_admin_note: 'QRIS masuk',
    });
  });
});
