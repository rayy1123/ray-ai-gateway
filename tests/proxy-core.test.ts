import { describe, it, expect, vi } from 'vitest';
import {
  extractBearerKey,
  validateKeyRecord,
  buildUpstreamUrl,
  prepareUpstreamHeaders,
  injectStreamUsageOption,
  maskUpstreamError,
  sanitizeUpstreamBrandText,
  extractUsageFromObject,
  createSseUsageTransformStream,
  createTrackedSseStream,
} from '@/lib/proxy';
import type { ApiKeyRow } from '@/lib/supabase';

const baseKey = (overrides: Partial<ApiKeyRow> = {}): ApiKeyRow => ({
  id: 'k1',
  name: 'Buyer',
  notes: null,
  key_hash: 'h',
  key_prefix: 'ray-abcd...wxyz',
  is_active: true,
  expires_at: null,
  max_requests: null,
  max_tokens: null,
  used_requests: 0,
  used_prompt_tokens: 0,
  used_completion_tokens: 0,
  used_total_tokens: 0,
  last_used_at: null,
  created_at: '2026-12-01T00:00:00Z',
  updated_at: '2026-12-01T00:00:00Z',
  ...overrides,
});

describe('proxy key extraction and validation', () => {
  it('extracts ray- key from Authorization Bearer or x-api-key', () => {
    expect(extractBearerKey(new Headers({ authorization: 'Bearer ray-abc123' }))).toBe('ray-abc123');
    expect(extractBearerKey(new Headers({ 'x-api-key': 'ray-xyz789' }))).toBe('ray-xyz789');
    expect(extractBearerKey(new Headers({ authorization: 'Bearer sk-not-ray' }))).toBeNull();
    expect(extractBearerKey(new Headers())).toBeNull();
  });

  it('enforces active, expiry, request quota, and token quota before upstream call', () => {
    const now = new Date('2026-12-02T12:00:00Z');
    expect(validateKeyRecord(null, now)).toMatchObject({ ok: false, status: 401, code: 'invalid_api_key' });
    expect(validateKeyRecord(baseKey({ is_active: false }), now)).toMatchObject({ ok: false, status: 403, code: 'key_disabled' });
    expect(validateKeyRecord(baseKey({ expires_at: '2026-12-02T11:59:59Z' }), now)).toMatchObject({ ok: false, status: 403, code: 'key_expired' });
    expect(validateKeyRecord(baseKey({ max_requests: 10, used_requests: 10 }), now)).toMatchObject({ ok: false, status: 429, code: 'quota_exceeded' });
    expect(validateKeyRecord(baseKey({ max_tokens: 1000, used_total_tokens: 1000 }), now)).toMatchObject({ ok: false, status: 429, code: 'token_quota_exceeded' });
    expect(validateKeyRecord(baseKey({ max_requests: 10, used_requests: 9 }), now)).toMatchObject({ ok: true });
  });
});

describe('upstream URL, headers, body injection, and error masking', () => {
  it('builds upstream URL cleanly without duplicate /v1 or double slashes', () => {
    expect(buildUpstreamUrl('https://ai.geraikita.com/v1/', ['chat', 'completions'], '?foo=1'))
      .toBe('https://ai.geraikita.com/v1/chat/completions?foo=1');
    expect(buildUpstreamUrl('https://ai.geraikita.com/v1', ['models'], ''))
      .toBe('https://ai.geraikita.com/v1/models');
    expect(buildUpstreamUrl('https://ai.geraikita.com/v1', ['v1', 'models'], ''))
      .toBe('https://ai.geraikita.com/v1/models');
  });

  it('strips buyer authorization, cookie, and hop-by-hop headers and injects upstream bearer', () => {
    const headers = prepareUpstreamHeaders(
      new Headers({
        authorization: 'Bearer ray-123',
        cookie: 'ray_admin_session=secret',
        host: 'ray.example.com',
        'content-type': 'application/json',
        'content-length': '42',
        'x-api-key': 'ray-123',
      }),
      'sk-upstream-secret'
    );
    expect(headers.get('authorization')).toBe('Bearer sk-upstream-secret');
    expect(headers.get('cookie')).toBeNull();
    expect(headers.get('x-api-key')).toBeNull();
    expect(headers.get('host')).toBeNull();
    expect(headers.get('content-length')).toBeNull();
    expect(headers.get('content-type')).toBe('application/json');
  });

  it('injects stream_options.include_usage while preserving existing stream_options', () => {
    const injected = injectStreamUsageOption(
      JSON.stringify({ model: 'gpt-4o', stream: true, stream_options: { custom: true } }),
      'chat/completions'
    );
    expect(injected.isStream).toBe(true);
    expect(injected.model).toBe('gpt-4o');
    expect(JSON.parse(injected.bodyText).stream_options).toEqual({ custom: true, include_usage: true });

    const nonChat = injectStreamUsageOption(
      JSON.stringify({ model: 'o3', stream: true }),
      'responses'
    );
    expect(nonChat.isStream).toBe(true);
    expect(JSON.parse(nonChat.bodyText).stream_options).toBeUndefined();

    const invalid = injectStreamUsageOption('{not-json', 'chat/completions');
    expect(invalid.bodyText).toBe('{not-json');
    expect(invalid.isStream).toBe(false);
  });

  it('masks upstream 401/403, 429, and 5xx errors as neutral Ray AI errors without leaking private branding', () => {
    const err401 = maskUpstreamError(401);
    expect(err401).toMatchObject({ status: 503, code: 'upstream_auth_unavailable' });
    expect(err401?.message.toLowerCase()).not.toContain('geraikita');
    expect(maskUpstreamError(403)).toMatchObject({ status: 503, code: 'upstream_auth_unavailable' });
    const err429 = maskUpstreamError(429);
    expect(err429).toMatchObject({ status: 429, code: 'upstream_rate_limited' });
    expect(err429?.message.toLowerCase()).not.toContain('geraikita');
    expect(maskUpstreamError(500)).toMatchObject({ status: 502, code: 'upstream_unavailable' });
    expect(maskUpstreamError(502)).toMatchObject({ status: 502, code: 'upstream_unavailable' });
    expect(maskUpstreamError(503)).toMatchObject({ status: 503, code: 'upstream_unavailable' });
    expect(maskUpstreamError(400)).toBeNull();
  });

  it('sanitizes accidental upstream brand references from error payloads', () => {
    const cleaned = sanitizeUpstreamBrandText(
      'API GeraiKita sedang ramai. Cek https://ai.geraikita.com atau GeraiPoints Anda.'
    );
    expect(cleaned.toLowerCase()).not.toContain('geraikita');
    expect(cleaned.toLowerCase()).not.toContain('geraipoint');
    expect(cleaned).toContain('Ray AI');
    expect(cleaned).toContain('Ray-Point');
  });

  it('normalizes both chat/completions and responses usage shapes', () => {
    expect(extractUsageFromObject({ model: 'gpt-4o', usage: { prompt_tokens: 10, completion_tokens: 20, total_tokens: 30 } }))
      .toEqual({ model: 'gpt-4o', promptTokens: 10, completionTokens: 20, totalTokens: 30 });
    expect(extractUsageFromObject({ response: { model: 'o3', usage: { input_tokens: 7, output_tokens: 5, total_tokens: 12 } } }))
      .toEqual({ model: 'o3', promptTokens: 7, completionTokens: 5, totalTokens: 12 });
  });
});

describe('SSE pass-through TransformStream', () => {
  it('passes bytes through unchanged and extracts usage across split chunks', async () => {
    const onComplete = vi.fn();
    const ts = createSseUsageTransformStream(onComplete);
    const enc = new TextEncoder();
    const dec = new TextDecoder();

    const chunk1 =
      'data: {"id":"1","model":"gpt-4o-mini","choices":[{"delta":{"content":"hi"}}]}\n\n' +
      'data: {"id":"1","choices":[],';
    const chunk2 =
      '"usage":{"prompt_tokens":11,"completion_tokens":4,"total_tokens":15}}\n\ndata: [DONE]\n\n';

    const writer = ts.writable.getWriter();
    const reader = ts.readable.getReader();

    const readAll = (async () => {
      let out = '';
      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        out += dec.decode(value, { stream: true });
      }
      return out;
    })();

    await writer.write(enc.encode(chunk1));
    await writer.write(enc.encode(chunk2));
    await writer.close();

    const output = await readAll;
    expect(output).toBe(chunk1 + chunk2);
    expect(onComplete).toHaveBeenCalledWith({
      model: 'gpt-4o-mini',
      promptTokens: 11,
      completionTokens: 4,
      totalTokens: 15,
    });
  });

  it('calls onComplete once when downstream client cancels SSE stream mid-flight', async () => {
    const onComplete = vi.fn();
    const enc = new TextEncoder();
    const upstreamStream = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(
          enc.encode('data: {"id":"1","model":"gpt-4o","choices":[{"delta":{"content":"hi"}}]}\n\n')
        );
      },
    });

    const tracked = createTrackedSseStream(upstreamStream, onComplete);
    const reader = tracked.getReader();
    const first = await reader.read();
    expect(first.done).toBe(false);

    await reader.cancel('client disconnected');
    expect(onComplete).toHaveBeenCalledTimes(1);
    expect(onComplete).toHaveBeenCalledWith({
      model: 'gpt-4o',
      promptTokens: 0,
      completionTokens: 0,
      totalTokens: 0,
    });
  });
});
