import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import type { ApiKeyRow } from '@/lib/supabase';

const mockRpc = vi.fn();
const mockMaybeSingle = vi.fn();

vi.mock('@/lib/supabase', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/supabase')>();
  return {
    ...actual,
    getSupabaseAdmin: () => ({
      from: () => ({
        select: () => ({
          eq: () => ({
            maybeSingle: mockMaybeSingle,
          }),
        }),
      }),
      rpc: mockRpc,
    }),
  };
});

import { GET, POST, OPTIONS } from '@/app/v1/[...path]/route';

const activeKey: ApiKeyRow = {
  id: '00000000-0000-0000-0000-000000000001',
  name: 'Buyer Test',
  notes: null,
  key_hash: 'hash',
  key_prefix: 'ray-test...1234',
  is_active: true,
  expires_at: null,
  max_requests: 100,
  max_tokens: 100000,
  used_requests: 0,
  used_prompt_tokens: 0,
  used_completion_tokens: 0,
  used_total_tokens: 0,
  last_used_at: null,
  created_at: '2026-12-01T00:00:00Z',
  updated_at: '2026-12-01T00:00:00Z',
};

describe('/v1/[...path] Edge proxy route', () => {
  const originalEnv = { ...process.env };
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    process.env.UPSTREAM_BASE_URL = 'https://ai.geraikita.com/v1';
    process.env.UPSTREAM_API_KEY = 'sk-secret-upstream';
    mockRpc.mockReset().mockResolvedValue({ error: null });
    mockMaybeSingle.mockReset().mockResolvedValue({ data: activeKey, error: null });
  });

  afterEach(() => {
    process.env = { ...originalEnv };
    globalThis.fetch = originalFetch;
  });

  it('handles OPTIONS preflight with CORS headers', async () => {
    const res = await OPTIONS();
    expect(res.status).toBe(204);
    expect(res.headers.get('access-control-allow-origin')).toBe('*');
  });

  it('rejects missing or invalid prefix key before touching upstream', async () => {
    const fetchSpy = vi.fn();
    globalThis.fetch = fetchSpy;

    const res = await GET(new Request('https://ray.example.com/v1/models'), {
      params: Promise.resolve({ path: ['models'] }),
    });
    expect(res.status).toBe(401);
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('forwards GET /v1/models with upstream secret and records usage', async () => {
    const fetchSpy = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ object: 'list', data: [{ id: 'gpt-4o' }] }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      })
    );
    globalThis.fetch = fetchSpy;

    const res = await GET(
      new Request('https://ray.example.com/v1/models', {
        headers: { authorization: 'Bearer ray-validkey1234567890' },
      }),
      { params: Promise.resolve({ path: ['models'] }) }
    );

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ object: 'list', data: [{ id: 'gpt-4o' }] });

    const [calledUrl, calledInit] = fetchSpy.mock.calls[0];
    expect(calledUrl).toBe('https://ai.geraikita.com/v1/models');
    expect((calledInit.headers as Headers).get('authorization')).toBe('Bearer sk-secret-upstream');
    expect(mockRpc).toHaveBeenCalledWith(
      'record_api_key_usage',
      expect.objectContaining({
        p_api_key_id: activeKey.id,
        p_method: 'GET',
        p_path: '/v1/models',
        p_status_code: 200,
      })
    );
  });

  it('masks upstream 401/403 error and never leaks upstream text', async () => {
    globalThis.fetch = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ error: { message: 'Invalid upstream key at ai.geraikita.com' } }), {
        status: 401,
        headers: { 'content-type': 'application/json' },
      })
    );

    const res = await POST(
      new Request('https://ray.example.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          authorization: 'Bearer ray-validkey1234567890',
          'content-type': 'application/json',
        },
        body: JSON.stringify({ model: 'gpt-4o', messages: [{ role: 'user', content: 'hi' }] }),
      }),
      { params: Promise.resolve({ path: ['chat', 'completions'] }) }
    );

    expect(res.status).toBe(503);
    const bodyText = await res.text();
    expect(bodyText).not.toContain('ai.geraikita.com');
    expect(bodyText).not.toContain('Invalid upstream key');
    expect(JSON.parse(bodyText).error.code).toBe('upstream_auth_unavailable');
    expect(mockRpc).toHaveBeenCalledWith(
      'record_api_key_usage',
      expect.objectContaining({
        p_status_code: 503,
        p_error_code: 'upstream_auth_unavailable',
      })
    );
  });

  it('masks upstream 429 rate-limit message so upstream brand text never leaks to OpenCode', async () => {
    globalThis.fetch = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          error: {
            message: 'API GeraiKita sedang ramai. Mohon tunggu sebentar lalu coba lagi.',
          },
        }),
        {
          status: 429,
          headers: { 'content-type': 'application/json' },
        }
      )
    );

    const res = await POST(
      new Request('https://ray.example.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          authorization: 'Bearer ray-validkey1234567890',
          'content-type': 'application/json',
        },
        body: JSON.stringify({ model: 'gpt-6-astra', messages: [{ role: 'user', content: 'hi' }] }),
      }),
      { params: Promise.resolve({ path: ['chat', 'completions'] }) }
    );

    expect(res.status).toBe(429);
    const bodyText = await res.text();
    expect(bodyText.toLowerCase()).not.toContain('geraikita');
    expect(JSON.parse(bodyText).error.code).toBe('upstream_rate_limited');
    expect(JSON.parse(bodyText).error.message).toContain('Server Ray AI sedang ramai');
  });

  it('streams SSE responses, injects include_usage, and records token usage on stream end', async () => {
    const enc = new TextEncoder();
    const sseBody = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(enc.encode('data: {"id":"1","model":"gpt-4o","choices":[{"delta":{"content":"Halo"}}]}\n\n'));
        controller.enqueue(enc.encode('data: {"id":"1","choices":[],"usage":{"prompt_tokens":12,"completion_tokens":8,"total_tokens":20}}\n\ndata: [DONE]\n\n'));
        controller.close();
      },
    });

    const fetchSpy = vi.fn().mockResolvedValue(
      new Response(sseBody, {
        status: 200,
        headers: { 'content-type': 'text/event-stream; charset=utf-8' },
      })
    );
    globalThis.fetch = fetchSpy;

    const res = await POST(
      new Request('https://ray.example.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          authorization: 'Bearer ray-validkey1234567890',
          'content-type': 'application/json',
        },
        body: JSON.stringify({
          model: 'gpt-4o',
          stream: true,
          messages: [{ role: 'user', content: 'Halo' }],
        }),
      }),
      { params: Promise.resolve({ path: ['chat', 'completions'] }) }
    );

    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toContain('text/event-stream');

    const sentPayload = JSON.parse(fetchSpy.mock.calls[0][1].body as string);
    expect(sentPayload.stream_options).toEqual({ include_usage: true });

    const text = await res.text();
    expect(text).toContain('"content":"Halo"');
    expect(mockRpc).toHaveBeenCalledWith(
      'record_api_key_usage',
      expect.objectContaining({
        p_api_key_id: activeKey.id,
        p_is_stream: true,
        p_model: 'gpt-4o',
        p_prompt_tokens: 12,
        p_completion_tokens: 8,
        p_total_tokens: 20,
      })
    );
  });

  it('masks upstream 500 error body and strips upstream-identifying response headers', async () => {
    globalThis.fetch = vi.fn().mockResolvedValue(
      new Response('<html>Upstream crash at ai.geraikita.com</html>', {
        status: 500,
        headers: {
          'content-type': 'text/html',
          'x-served-by': 'internal-upstream-node',
          'x-oneapi-request-id': 'leak-123',
        },
      })
    );

    const res = await POST(
      new Request('https://ray.example.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          authorization: 'Bearer ray-validkey1234567890',
          cookie: 'ray_admin_session=should-not-forward',
          'content-type': 'application/json',
        },
        body: JSON.stringify({ model: 'gpt-4o', messages: [{ role: 'user', content: 'hi' }] }),
      }),
      { params: Promise.resolve({ path: ['chat', 'completions'] }) }
    );

    expect(res.status).toBe(502);
    expect(res.headers.get('x-served-by')).toBeNull();
    expect(res.headers.get('x-oneapi-request-id')).toBeNull();
    const text = await res.text();
    expect(text).not.toContain('ai.geraikita.com');
    expect(JSON.parse(text).error.code).toBe('upstream_unavailable');
  });

  it('strips non-allowlisted upstream headers even on 200 OK responses', async () => {
    globalThis.fetch = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ object: 'list', data: [] }), {
        status: 200,
        headers: {
          'content-type': 'application/json',
          'x-litellm-version': '1.0.0',
          'x-ratelimit-remaining-requests': '99',
        },
      })
    );

    const res = await GET(
      new Request('https://ray.example.com/v1/models', {
        headers: { authorization: 'Bearer ray-validkey1234567890' },
      }),
      { params: Promise.resolve({ path: ['models'] }) }
    );

    expect(res.status).toBe(200);
    expect(res.headers.get('x-litellm-version')).toBeNull();
    expect(res.headers.get('x-ratelimit-remaining-requests')).toBe('99');
  });

  it('uses per-key encrypted upstream_api_key when present without needing global UPSTREAM_API_KEY', async () => {
    delete process.env.UPSTREAM_API_KEY;
    process.env.ADMIN_SESSION_SECRET = 'session-secret-0123456789abcdef';
    const { encryptSecret } = await import('@/lib/crypto');
    const encrypted = await encryptSecret('gk-per-buyer-secret-123', process.env.ADMIN_SESSION_SECRET);

    mockMaybeSingle.mockResolvedValueOnce({
      data: {
        ...activeKey,
        upstream_key_encrypted: encrypted,
        upstream_key_prefix: 'gk-per-...-123',
      },
      error: null,
    });

    const fetchSpy = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ object: 'list', data: [] }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      })
    );
    globalThis.fetch = fetchSpy;

    const res = await GET(
      new Request('https://ray.example.com/v1/models', {
        headers: { authorization: 'Bearer ray-validkey1234567890' },
      }),
      { params: Promise.resolve({ path: ['models'] }) }
    );

    expect(res.status).toBe(200);
    const [, calledInit] = fetchSpy.mock.calls[0];
    expect((calledInit.headers as Headers).get('authorization')).toBe('Bearer gk-per-buyer-secret-123');
  });
});
