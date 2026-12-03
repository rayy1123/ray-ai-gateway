import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { createAdminCookieHeader } from '@/lib/admin-auth';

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

import { POST as loginPost } from '@/app/api/admin/login/route';
import { POST as logoutPost } from '@/app/api/admin/logout/route';
import { GET as keysGet, POST as keysPost } from '@/app/api/admin/keys/route';
import { PATCH as keyPatch, DELETE as keyDelete } from '@/app/api/admin/keys/[id]/route';
import { GET as logsGet } from '@/app/api/admin/logs/route';

describe('admin API routes', () => {
  const originalEnv = { ...process.env };
  let validCookieHeader = '';

  beforeEach(async () => {
    process.env.ADMIN_PASSWORD = 'admin-secret-password';
    process.env.ADMIN_SESSION_SECRET = 'session-secret-0123456789abcdef';
    mockFrom.mockReset();
    mockRpc.mockReset();
    const setCookie = await createAdminCookieHeader(3600);
    validCookieHeader = setCookie.split(';')[0];
  });

  afterEach(() => {
    process.env = { ...originalEnv };
  });

  it('rejects unauthenticated requests to /api/admin/keys', async () => {
    const res = await keysGet(new Request('https://ray.example.com/api/admin/keys'));
    expect(res.status).toBe(401);
  });

  it('validates password on login and sets/clears HttpOnly cookie', async () => {
    const badRes = await loginPost(
      new Request('https://ray.example.com/api/admin/login', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ password: 'wrong' }),
      })
    );
    expect(badRes.status).toBe(401);

    const okRes = await loginPost(
      new Request('https://ray.example.com/api/admin/login', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ password: 'admin-secret-password' }),
      })
    );
    expect(okRes.status).toBe(200);
    expect(okRes.headers.get('set-cookie')).toContain('ray_admin_session=');
    expect(okRes.headers.get('set-cookie')).toContain('HttpOnly');

    const outRes = await logoutPost();
    expect(outRes.status).toBe(200);
    expect(outRes.headers.get('set-cookie')).toContain('Max-Age=0');
  });

  it('creates a new ray- API key storing only key_hash and returning rawKey once', async () => {
    const insertedPayloads: Record<string, unknown>[] = [];
    mockFrom.mockImplementation(() => ({
      insert: (payload: Record<string, unknown>) => {
        insertedPayloads.push(payload);
        return {
          select: () => ({
            single: async () => ({
              data: { id: 'key-1', ...payload, used_requests: 0, used_total_tokens: 0 },
              error: null,
            }),
          }),
        };
      },
    }));

    const res = await keysPost(
      new Request('https://ray.example.com/api/admin/keys', {
        method: 'POST',
        headers: {
          cookie: validCookieHeader,
          'content-type': 'application/json',
        },
        body: JSON.stringify({
          name: 'Budi OpenCode',
          maxRequests: 500,
          maxTokens: 1000000,
          upstreamApiKey: 'gk-budi-secret-9999',
        }),
      })
    );

    expect(res.status).toBe(201);
    const json = await res.json();
    expect(json.rawKey).toMatch(/^ray-[A-Za-z0-9]{40,}$/);
    expect(insertedPayloads[0].key_hash).toMatch(/^[0-9a-f]{64}$/);
    expect(insertedPayloads[0].upstream_key_prefix).toBe('gk-budi...9999');
    expect(typeof insertedPayloads[0].upstream_key_encrypted).toBe('string');
    expect(JSON.stringify(insertedPayloads[0])).not.toContain(json.rawKey);
    expect(JSON.stringify(insertedPayloads[0])).not.toContain('gk-budi-secret-9999');
  });

  it('supports update, reset_usage, regenerate, and delete on /api/admin/keys/[id]', async () => {
    mockRpc.mockResolvedValue({
      data: [{ id: 'key-1', name: 'Budi', used_requests: 0, used_total_tokens: 0 }],
      error: null,
    });

    const resetRes = await keyPatch(
      new Request('https://ray.example.com/api/admin/keys/key-1', {
        method: 'PATCH',
        headers: { cookie: validCookieHeader, 'content-type': 'application/json' },
        body: JSON.stringify({ action: 'reset_usage' }),
      }),
      { params: Promise.resolve({ id: 'key-1' }) }
    );
    expect(resetRes.status).toBe(200);
    expect(mockRpc).toHaveBeenCalledWith('reset_api_key_usage', { p_api_key_id: 'key-1' });

    const updatedPayloads: Record<string, unknown>[] = [];
    mockFrom.mockImplementation(() => ({
      update: (payload: Record<string, unknown>) => {
        updatedPayloads.push(payload);
        return {
          eq: () => ({
            select: () => ({
              single: async () => ({
                data: { id: 'key-1', name: 'Budi', ...payload },
                error: null,
              }),
            }),
          }),
        };
      },
      delete: () => ({
        eq: async () => ({ error: null }),
      }),
    }));

    const regenRes = await keyPatch(
      new Request('https://ray.example.com/api/admin/keys/key-1', {
        method: 'PATCH',
        headers: { cookie: validCookieHeader, 'content-type': 'application/json' },
        body: JSON.stringify({ action: 'regenerate' }),
      }),
      { params: Promise.resolve({ id: 'key-1' }) }
    );
    expect(regenRes.status).toBe(200);
    const regenJson = await regenRes.json();
    expect(regenJson.rawKey).toMatch(/^ray-/);
    expect(updatedPayloads[0].key_hash).toMatch(/^[0-9a-f]{64}$/);

    const delRes = await keyDelete(
      new Request('https://ray.example.com/api/admin/keys/key-1', {
        method: 'DELETE',
        headers: { cookie: validCookieHeader },
      }),
      { params: Promise.resolve({ id: 'key-1' }) }
    );
    expect(delRes.status).toBe(200);
    expect(await delRes.json()).toEqual({ deleted: true });
  });

  it('lists usage logs with optional apiKeyId filter', async () => {
    const eqSpy = vi.fn().mockResolvedValue({
      data: [{ id: 'log-1', api_key_id: 'key-1', model: 'gpt-4o', total_tokens: 42 }],
      error: null,
    });
    mockFrom.mockImplementation(() => ({
      select: () => ({
        order: () => ({
          limit: () => ({
            eq: eqSpy,
          }),
        }),
      }),
    }));

    const res = await logsGet(
      new Request('https://ray.example.com/api/admin/logs?apiKeyId=key-1&limit=25', {
        headers: { cookie: validCookieHeader },
      })
    );
    expect(res.status).toBe(200);
    expect(eqSpy).toHaveBeenCalledWith('api_key_id', 'key-1');
    const json = await res.json();
    expect(json.logs).toHaveLength(1);
  });
});
