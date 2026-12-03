import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import type { ApiKeyRow } from '@/lib/supabase';

const mockMaybeSingle = vi.fn();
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

import { POST as checkBalancePost } from '@/app/api/public/check-balance/route';
import { GET as statusGet } from '@/app/api/public/status/route';
import { GET as proxyGet } from '@/app/v1/[...path]/route';

const sampleKey: ApiKeyRow = {
  id: '00000000-0000-0000-0000-000000000099',
  customer_id: null,
  name: 'Paket Pro Budi',
  notes: 'private admin note should not leak',
  key_hash: 'secret-sha256-hash',
  key_prefix: 'ray-budi...9999',
  upstream_key_encrypted: 'v1.secret.cipher',
  upstream_key_prefix: 'gk-priv...1111',
  is_active: true,
  expires_at: '2026-12-31T00:00:00Z',
  max_requests: 500,
  max_tokens: 1000000,
  used_requests: 42,
  used_prompt_tokens: 12000,
  used_completion_tokens: 8000,
  used_total_tokens: 20000,
  last_used_at: '2026-12-03T01:00:00Z',
  created_at: '2026-12-01T00:00:00Z',
  updated_at: '2026-12-03T01:00:00Z',
};

describe('public key balance checker, /v1/balance, and /api/public/status', () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    mockMaybeSingle.mockReset();
    mockFrom.mockReset();
    mockRpc.mockReset();
    mockFrom.mockImplementation(() => ({
      select: () => ({
        eq: () => ({
          maybeSingle: mockMaybeSingle,
        }),
      }),
    }));
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  it('rejects non-ray keys on POST /api/public/check-balance and returns sanitized balance info', async () => {
    const badRes = await checkBalancePost(
      new Request('https://ray.example.com/api/public/check-balance', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ apiKey: 'gk-wrong-prefix' }),
      })
    );
    expect(badRes.status).toBe(400);

    mockMaybeSingle.mockResolvedValueOnce({ data: sampleKey, error: null });
    const okRes = await checkBalancePost(
      new Request('https://ray.example.com/api/public/check-balance', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ apiKey: 'ray-valid-test-key-123456' }),
      })
    );
    expect(okRes.status).toBe(200);
    const json = await okRes.json();
    expect(json).toMatchObject({
      keyPrefix: 'ray-budi...9999',
      name: 'Paket Pro Budi',
      status: 'active',
      usedRequests: 42,
      maxRequests: 500,
      remainingRequests: 458,
      usedTotalTokens: 20000,
      maxTokens: 1000000,
      remainingTokens: 980000,
    });
    const serialized = JSON.stringify(json);
    expect(serialized).not.toContain('secret-sha256-hash');
    expect(serialized).not.toContain('gk-priv');
    expect(serialized).not.toContain('private admin note');
  });

  it('serves GET /v1/balance locally without calling upstream fetch', async () => {
    const fetchSpy = vi.fn();
    globalThis.fetch = fetchSpy;
    mockMaybeSingle.mockResolvedValueOnce({ data: sampleKey, error: null });

    const res = await proxyGet(
      new Request('https://ray.example.com/v1/balance', {
        headers: { authorization: 'Bearer ray-valid-test-key-123456' },
      }),
      { params: Promise.resolve({ path: ['balance'] }) }
    );

    expect(res.status).toBe(200);
    expect(fetchSpy).not.toHaveBeenCalled();
    const json = await res.json();
    expect(json).toMatchObject({
      object: 'ray.balance',
      key_prefix: 'ray-budi...9999',
      status: 'active',
      requests: { used: 42, max: 500, remaining: 458 },
      tokens: { used: 20000, max: 1000000, remaining: 980000 },
    });
  });

  it('aggregates anonymized operational metrics on GET /api/public/status', async () => {
    mockFrom.mockImplementation(() => ({
      select: () => ({
        gte: () => ({
          order: () => ({
            limit: async () => ({
              data: [
                { model: 'claude-opus-5-5', status_code: 200, latency_ms: 420, total_tokens: 1500, created_at: '2026-12-03T01:00:00Z' },
                { model: 'claude-opus-5-5', status_code: 200, latency_ms: 580, total_tokens: 2500, created_at: '2026-12-03T01:01:00Z' },
                { model: 'gpt-6-2-sol', status_code: 502, latency_ms: 900, total_tokens: 0, created_at: '2026-12-03T01:02:00Z' },
              ],
              error: null,
            }),
          }),
        }),
      }),
    }));

    const res = await statusGet(new Request('https://ray.example.com/api/public/status?window=24h'));
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.summary).toMatchObject({
      totalRequests: 3,
      successRate: 66.7,
      totalTokens: 4000,
    });
    expect(json.models).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ model: 'claude-opus-5-5', requests: 2, successRate: 100, status: 'operational' }),
        expect.objectContaining({ model: 'gpt-6-2-sol', requests: 1, successRate: 0, status: 'degraded' }),
      ])
    );
  });
});
