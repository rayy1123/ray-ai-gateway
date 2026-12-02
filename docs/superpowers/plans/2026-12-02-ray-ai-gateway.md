# Ray AI API Gateway Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build and verify the Ray AI (Geraikita) OpenAI-compatible reverse-proxy API Gateway, admin dashboard, and buyer documentation site using Next.js App Router (Vercel) and Supabase (PostgreSQL).

**Architecture:** A single Next.js App Router application hosts the public Clean Light SaaS buyer docs (`/`), cookie-authenticated admin UI (`/admin`, `/admin/login`), admin REST API (`/api/admin/*`), and an Edge Runtime OpenAI-compatible proxy (`/v1/[...path]`). The proxy validates `ray-...` API keys against SHA-256 hashes in Supabase, streams SSE responses through a pass-through `TransformStream` that extracts `usage` tokens without buffering, masks upstream `401`/`403` auth errors, and records usage atomically via a Supabase PostgreSQL RPC.

**Tech Stack:** Next.js 16 (App Router, TypeScript), Tailwind CSS v4, `@supabase/supabase-js`, `lucide-react`, Web Crypto & Web Streams APIs, Vitest.

**Spec:** `docs/superpowers/specs/2026-12-02-ray-ai-gateway-design.md`

## Global Constraints

- Brand: **Ray AI** (by **Geraikita**), visual direction: **Clean Light SaaS** (white/zinc light surfaces, clean contrast, blue/indigo accent).
- Target deploy: **Vercel** (Next.js App Router) + **Supabase** (PostgreSQL accessed server-side only via `SUPABASE_SERVICE_ROLE_KEY`).
- `/v1/[...path]` route handler MUST use Edge Runtime (`export const runtime = 'edge'`) and standard Web APIs (`fetch`, `ReadableStream`, `TransformStream`, `TextDecoder`, `crypto.subtle`) — no Node-only `fs`/`crypto` imports inside proxy or shared Edge modules.
- Upstream secrets (`UPSTREAM_BASE_URL`, `UPSTREAM_API_KEY`) and `SUPABASE_SERVICE_ROLE_KEY` MUST NEVER appear in client bundles, public responses, or error messages returned to buyers.
- Buyer API keys MUST use prefix `ray-`, stored only as SHA-256 hex `key_hash` + `key_prefix` (`ray-xxxx...yyyy`); plaintext key is returned only on creation or regeneration.
- Required environment variables: `UPSTREAM_BASE_URL`, `UPSTREAM_API_KEY`, `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `ADMIN_PASSWORD`, `ADMIN_SESSION_SECRET`.

## Review Focus

1. **Split SSE chunks across boundaries:** `data: {...}\n\n` JSON lines containing `usage` split across multiple `TransformStream` chunks must be line-buffered without dropping or altering downstream SSE bytes.
2. **Existing `stream_options` & `/v1/responses` token fields:** Injecting `stream_options: { include_usage: true }` must preserve existing `stream_options` keys and skip invalid/non-JSON bodies; usage extraction must normalize both `prompt_tokens`/`completion_tokens` and `input_tokens`/`output_tokens`.
3. **Upstream URL joining:** `UPSTREAM_BASE_URL` with or without a trailing slash (`https://ai.geraikita.com/v1` or `.../v1/`) combined with `/v1/chat/completions?x=1` must never produce `/v1/v1/` or double slashes.
4. **Upstream `401`/`403` masking:** Any `401` or `403` (HTML or JSON) from upstream must be replaced with a neutral Ray AI `503` OpenAI-error JSON response and never leaked.
5. **Pre-forward quota & lifecycle enforcement:** Disabled (`is_active = false`), expired (`expires_at <= now`), or exhausted (`used_requests >= max_requests` or `used_total_tokens >= max_tokens`) keys must be rejected before any upstream `fetch` occurs.

---

## File Map

- `package.json`, `tsconfig.json`, `next.config.ts`, `postcss.config.mjs`, `vitest.config.ts`, `.gitignore`, `.env.example` — Project scaffold, dependencies, test runner, and env template.
- `supabase/schema.sql` — `api_keys` and `usage_logs` tables, indexes, RLS lockdown, `record_api_key_usage` and `reset_api_key_usage` RPCs.
- `src/lib/env.ts` — Server environment configuration getters.
- `src/lib/crypto.ts` — Edge-safe `hashApiKey`, `generateRayApiKey`, `formatKeyPrefix`, `signAdminSession`, `verifyAdminSession`, `constantTimeEqual`.
- `src/lib/supabase.ts` — `getSupabaseAdmin()` factory and DB/API TypeScript types.
- `src/lib/admin-auth.ts` — `ADMIN_SESSION_COOKIE`, cookie signing/verification helpers, `isAdminAuthenticated()`, `setAdminSessionCookie()`, `clearAdminSessionCookie()`.
- `src/lib/proxy.ts` — Pure Edge-safe proxy helpers (`extractBearerKey`, `validateKeyRecord`, `buildUpstreamUrl`, `prepareUpstreamHeaders`, `injectStreamUsageOption`, `maskUpstreamError`, `extractUsageFromObject`, `createSseUsageTransformStream`).
- `src/app/v1/[...path]/route.ts` — Edge Runtime OpenAI-compatible reverse proxy (`GET`, `POST`, `PUT`, `PATCH`, `DELETE`, `OPTIONS`).
- `src/app/api/admin/login/route.ts`, `src/app/api/admin/logout/route.ts` — Admin session auth endpoints.
- `src/app/api/admin/keys/route.ts`, `src/app/api/admin/keys/[id]/route.ts` — Admin CRUD, toggle, reset usage, and key regeneration APIs.
- `src/app/api/admin/logs/route.ts` — Admin usage summary and log listing API.
- `src/app/layout.tsx`, `src/app/globals.css`, `src/components/Navbar.tsx`, `src/components/CodeTabs.tsx`, `src/app/page.tsx` — Clean Light SaaS shell and Ray AI buyer documentation page.
- `src/app/admin/login/page.tsx`, `src/app/admin/page.tsx`, `src/components/AdminDashboard.tsx`, `src/components/KeyFormModal.tsx`, `src/components/CreatedKeyModal.tsx`, `src/components/UsageLogsPanel.tsx` — Admin login and full dashboard UI.
- `README.md` — Setup & Vercel/Supabase deployment guide.

---

### Task 1: Project Scaffold, Vitest Setup & Supabase Schema

**Files:**
- Create: `package.json`, `tsconfig.json`, `next.config.ts`, `postcss.config.mjs`, `vitest.config.ts`, `.gitignore`, `.env.example`, `supabase/schema.sql`, `src/lib/env.ts`
- Test: `tests/schema-and-env.test.ts`

**Interfaces:**
- Produces:
  - `getUpstreamConfig(): { baseUrl: string; apiKey: string }` in `src/lib/env.ts`
  - `getSupabaseConfig(): { url: string; serviceRoleKey: string }` in `src/lib/env.ts`
  - `getAdminConfig(): { password: string; sessionSecret: string }` in `src/lib/env.ts`
  - Supabase schema `supabase/schema.sql` with `api_keys`, `usage_logs`, `record_api_key_usage`, and `reset_api_key_usage`.

- [ ] **Step 1: Initialize git, package.json, Next.js/Tailwind/Supabase/Vitest config**

Initialize `git init` in repo root, install dependencies (`next`, `react`, `react-dom`, `@supabase/supabase-js`, `lucide-react`, devDeps `typescript`, `@types/node`, `@types/react`, `@types/react-dom`, `tailwindcss`, `@tailwindcss/postcss`, `vitest`, `@vitejs/plugin-react`), configure `tsconfig.json` with `@/* -> ./src/*`, `next.config.ts`, `postcss.config.mjs`, `vitest.config.ts` (alias `@` -> `src`), `.gitignore` (including `.env*`, `.next`, `node_modules`, `.superpowers`), and `.env.example`.

- [ ] **Step 2: Write the failing test for `env.ts` and `supabase/schema.sql` invariants**

```ts
// tests/schema-and-env.test.ts
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { getUpstreamConfig, getSupabaseConfig, getAdminConfig } from '@/lib/env';

describe('env config', () => {
  const originalEnv = { ...process.env };
  afterEach(() => { process.env = { ...originalEnv }; });

  it('throws clear error when required env vars are missing', () => {
    delete process.env.UPSTREAM_BASE_URL;
    expect(() => getUpstreamConfig()).toThrow(/UPSTREAM_BASE_URL/);
  });

  it('normalizes trailing slash from UPSTREAM_BASE_URL', () => {
    process.env.UPSTREAM_BASE_URL = 'https://ai.geraikita.com/v1///';
    process.env.UPSTREAM_API_KEY = 'sk-upstream-test';
    expect(getUpstreamConfig()).toEqual({
      baseUrl: 'https://ai.geraikita.com/v1',
      apiKey: 'sk-upstream-test',
    });
  });

  it('reads supabase and admin configs', () => {
    process.env.SUPABASE_URL = 'https://proj.supabase.co';
    process.env.SUPABASE_SERVICE_ROLE_KEY = 'srk';
    process.env.ADMIN_PASSWORD = 'pw';
    process.env.ADMIN_SESSION_SECRET = 'sec';
    expect(getSupabaseConfig()).toEqual({ url: 'https://proj.supabase.co', serviceRoleKey: 'srk' });
    expect(getAdminConfig()).toEqual({ password: 'pw', sessionSecret: 'sec' });
  });
});

describe('supabase schema.sql', () => {
  it('defines api_keys, usage_logs, RLS lockdown, and atomic RPCs', () => {
    const sql = fs.readFileSync(path.join(process.cwd(), 'supabase/schema.sql'), 'utf8');
    expect(sql).toMatch(/create table if not exists public\.api_keys/i);
    expect(sql).toMatch(/create table if not exists public\.usage_logs/i);
    expect(sql).toMatch(/enable row level security/i);
    expect(sql).toMatch(/create or replace function public\.record_api_key_usage/i);
    expect(sql).toMatch(/create or replace function public\.reset_api_key_usage/i);
  });
});
```

- [ ] **Step 3: Run test to verify it fails**

Run: `npx vitest run tests/schema-and-env.test.ts`
Expected: FAIL (missing `src/lib/env.ts` and `supabase/schema.sql`).

- [ ] **Step 4: Implement `src/lib/env.ts` and `supabase/schema.sql`**

- `src/lib/env.ts`: Implement `requireEnv(name)` and the three typed config getters (`getUpstreamConfig` strips trailing `/` from `UPSTREAM_BASE_URL`).
- `supabase/schema.sql`: Define `api_keys` (`id`, `name`, `notes`, `key_hash`, `key_prefix`, `is_active`, `expires_at`, `max_requests`, `max_tokens`, `used_requests`, `used_prompt_tokens`, `used_completion_tokens`, `used_total_tokens`, `last_used_at`, `created_at`, `updated_at`), `usage_logs` (`id`, `api_key_id` FK cascade, `method`, `path`, `model`, `is_stream`, `status_code`, `prompt_tokens`, `completion_tokens`, `total_tokens`, `latency_ms`, `error_code`, `created_at`), indexes on `api_keys(key_hash)`, `usage_logs(api_key_id, created_at desc)`, `usage_logs(created_at desc)`, `enable row level security` on both tables with zero anon/authenticated policies, `record_api_key_usage(...)` atomic PL/pgSQL RPC (increments `used_requests + 1`, token counters, `last_used_at = now()`, `updated_at = now()`, and inserts into `usage_logs`), and `reset_api_key_usage(p_api_key_id uuid)` RPC.

- [ ] **Step 5: Run test to verify it passes and commit**

Run: `npx vitest run tests/schema-and-env.test.ts`
Expected: PASS (4 tests).
Commit: `chore: scaffold Ray AI project, env helpers, and Supabase schema`

---

### Task 2: Edge-Safe Crypto, Key Generation & Admin Session Helpers

**Files:**
- Create: `src/lib/crypto.ts`, `src/lib/supabase.ts`, `src/lib/admin-auth.ts`
- Test: `tests/crypto-and-auth.test.ts`

**Interfaces:**
- Consumes: `getSupabaseConfig`, `getAdminConfig` from `src/lib/env.ts`.
- Produces:
  - `hashApiKey(rawKey: string): Promise<string>`
  - `generateRayApiKey(): { rawKey: string; keyPrefix: string }`
  - `formatKeyPrefix(rawKey: string): string`
  - `constantTimeEqual(a: string, b: string): boolean`
  - `signAdminSession(secret: string, ttlSeconds?: number): Promise<string>`
  - `verifyAdminSession(token: string, secret: string, nowMs?: number): Promise<boolean>`
  - `getSupabaseAdmin(): SupabaseClient` and exported `ApiKeyRow`, `UsageLogRow` types in `src/lib/supabase.ts`
  - `ADMIN_SESSION_COOKIE`, `verifyAdminCookieValue(cookieValue: string | undefined): Promise<boolean>`, `createAdminCookieHeader(maxAgeSeconds?: number): Promise<string>`, `clearAdminCookieHeader(): string` in `src/lib/admin-auth.ts`.

- [ ] **Step 1: Write the failing test**

```ts
// tests/crypto-and-auth.test.ts
import { describe, it, expect } from 'vitest';
import {
  hashApiKey,
  generateRayApiKey,
  formatKeyPrefix,
  constantTimeEqual,
  signAdminSession,
  verifyAdminSession,
} from '@/lib/crypto';

describe('crypto helpers', () => {
  it('generates ray- prefixed keys with masked prefix and deterministic SHA-256 hash', async () => {
    const { rawKey, keyPrefix } = generateRayApiKey();
    expect(rawKey).toMatch(/^ray-[A-Za-z0-9]{40,}$/);
    expect(keyPrefix).toMatch(/^ray-[A-Za-z0-9]{4}\.\.\.[A-Za-z0-9]{4}$/);
    expect(formatKeyPrefix(rawKey)).toBe(keyPrefix);

    const h1 = await hashApiKey(rawKey);
    const h2 = await hashApiKey(rawKey);
    expect(h1).toMatch(/^[0-9a-f]{64}$/);
    expect(h1).toBe(h2);
  });

  it('signs and verifies admin session tokens with expiry and tamper checks', async () => {
    const secret = 'super-secret-signing-key';
    const token = await signAdminSession(secret, 60);
    expect(await verifyAdminSession(token, secret, Date.now())).toBe(true);
    expect(await verifyAdminSession(token, 'wrong-secret', Date.now())).toBe(false);
    expect(await verifyAdminSession(token + 'x', secret, Date.now())).toBe(false);
    expect(await verifyAdminSession(token, secret, Date.now() + 120_000)).toBe(false);
  });

  it('compares strings in constant time', () => {
    expect(constantTimeEqual('abc123', 'abc123')).toBe(true);
    expect(constantTimeEqual('abc123', 'abc124')).toBe(false);
    expect(constantTimeEqual('abc', 'abcd')).toBe(false);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run tests/crypto-and-auth.test.ts`
Expected: FAIL (module not found).

- [ ] **Step 3: Implement `src/lib/crypto.ts`, `src/lib/supabase.ts`, `src/lib/admin-auth.ts`**

- `src/lib/crypto.ts`: Use only `globalThis.crypto` (`getRandomValues` + `subtle.digest` + `subtle.importKey`/`sign`/`verify`) so it works identically in Vercel Edge Runtime and Node 24. `generateRayApiKey()` creates `ray-` + 48 base62 chars from `crypto.getRandomValues`. `signAdminSession` signs `exp.<nonce>` with HMAC-SHA256 hex/base64url.
- `src/lib/supabase.ts`: Export `ApiKeyRow`, `UsageLogRow`, and `getSupabaseAdmin()` creating `createClient(url, serviceRoleKey, { auth: { persistSession: false, autoRefreshToken: false } })`.
- `src/lib/admin-auth.ts`: Export `ADMIN_SESSION_COOKIE = 'ray_admin_session'`, cookie verification using `verifyAdminSession` + `getAdminConfig()`, and `requireAdminApiAuth(request)` returning `NextResponse` 401 on failure or `null` when authorized.

- [ ] **Step 4: Run test to verify it passes and commit**

Run: `npx vitest run tests/crypto-and-auth.test.ts`
Expected: PASS (3 tests).
Commit: `feat: add Edge-safe crypto, key generation, Supabase client, and admin session helpers`

---

### Task 3: Proxy Core Logic & SSE Usage Stream Parser

**Files:**
- Create: `src/lib/proxy.ts`
- Test: `tests/proxy-core.test.ts`

**Interfaces:**
- Consumes: `ApiKeyRow` from `src/lib/supabase.ts`.
- Produces:
  - `openAiErrorResponse(status: number, message: string, type: string, code: string): Response`
  - `extractBearerKey(headers: Headers): string | null`
  - `validateKeyRecord(record: ApiKeyRow | null, now?: Date): { ok: true; key: ApiKeyRow } | { ok: false; status: number; code: string; type: string; message: string }`
  - `buildUpstreamUrl(baseUrl: string, pathSegments: string[], search: string): string`
  - `prepareUpstreamHeaders(incomingHeaders: Headers, upstreamApiKey: string): Headers`
  - `injectStreamUsageOption(bodyText: string, upstreamPath: string): { bodyText: string; isStream: boolean; model: string | null }`
  - `maskUpstreamError(status: number): { status: number; code: string; type: string; message: string } | null`
  - `extractUsageFromObject(payload: unknown): { model: string | null; promptTokens: number; completionTokens: number; totalTokens: number } | null`
  - `createSseUsageTransformStream(onComplete: (stats: { model: string | null; promptTokens: number; completionTokens: number; totalTokens: number }) => Promise<void> | void): TransformStream<Uint8Array, Uint8Array>`

- [ ] **Step 1: Write the failing test covering all 5 Review Focus edge cases**

```ts
// tests/proxy-core.test.ts
import { describe, it, expect, vi } from 'vitest';
import {
  extractBearerKey,
  validateKeyRecord,
  buildUpstreamUrl,
  prepareUpstreamHeaders,
  injectStreamUsageOption,
  maskUpstreamError,
  extractUsageFromObject,
  createSseUsageTransformStream,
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
  });

  it('strips buyer authorization/hop-by-hop headers and injects upstream bearer', () => {
    const headers = prepareUpstreamHeaders(
      new Headers({ authorization: 'Bearer ray-123', host: 'ray.example.com', 'content-type': 'application/json', 'x-api-key': 'ray-123' }),
      'sk-upstream-secret'
    );
    expect(headers.get('authorization')).toBe('Bearer sk-upstream-secret');
    expect(headers.get('x-api-key')).toBeNull();
    expect(headers.get('host')).toBeNull();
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

    const invalid = injectStreamUsageOption('{not-json', 'chat/completions');
    expect(invalid.bodyText).toBe('{not-json');
    expect(invalid.isStream).toBe(false);
  });

  it('masks upstream 401/403 as neutral 503 Ray AI error', () => {
    expect(maskUpstreamError(401)).toMatchObject({ status: 503, code: 'upstream_auth_unavailable' });
    expect(maskUpstreamError(403)).toMatchObject({ status: 503, code: 'upstream_auth_unavailable' });
    expect(maskUpstreamError(400)).toBeNull();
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

    const chunk1 = 'data: {"id":"1","model":"gpt-4o-mini","choices":[{"delta":{"content":"hi"}}]}\n\n' +
      'data: {"id":"1","choices":[],';
    const chunk2 = '"usage":{"prompt_tokens":11,"completion_tokens":4,"total_tokens":15}}\n\ndata: [DONE]\n\n';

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
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run tests/proxy-core.test.ts`
Expected: FAIL (module `@/lib/proxy` not found).

- [ ] **Step 3: Implement `src/lib/proxy.ts`**

Implement all exported pure helpers cleanly in TypeScript using Web Streams (`TransformStream`, `TextDecoder`, `Headers`, `Response`). Note: in `createSseUsageTransformStream`, carry a `lineBuffer` string across `transform()` calls, process complete `\n` lines in `transform()` + remaining buffer in `flush()`, ignore `[DONE]` and malformed JSON lines gracefully, and always `controller.enqueue(chunk)` immediately for zero-buffering pass-through.

- [ ] **Step 4: Run test to verify it passes and commit**

Run: `npx vitest run tests/proxy-core.test.ts`
Expected: PASS (8 tests).
Commit: `feat: add Edge-safe proxy validation, masking, and SSE usage parser`

---

### Task 4: Edge `/v1/[...path]` Proxy Route Handler

**Files:**
- Create: `src/app/v1/[...path]/route.ts`
- Test: `tests/proxy-route.test.ts`

**Interfaces:**
- Consumes: `getUpstreamConfig` (`src/lib/env.ts`), `hashApiKey` (`src/lib/crypto.ts`), `getSupabaseAdmin` (`src/lib/supabase.ts`), and all proxy helpers from `src/lib/proxy.ts`.
- Produces: Next.js Edge Route Handler (`export const runtime = 'edge'`, `export const dynamic = 'force-dynamic'`) exporting `GET`, `POST`, `PUT`, `PATCH`, `DELETE`, `OPTIONS`.

- [ ] **Step 1: Write the failing integration test for `/v1/[...path]`**

Test with mocked `@/lib/supabase` and mocked `globalThis.fetch`:
1. `OPTIONS` returns `204` with CORS headers.
2. Missing/non-`ray-` key returns `401` OpenAI JSON without calling upstream `fetch`.
3. Valid key + non-streaming `GET /v1/models` forwards with `Authorization: Bearer <UPSTREAM_API_KEY>`, returns upstream JSON, and calls `record_api_key_usage` RPC.
4. Valid key + upstream `401`/`403` returns `503` neutral Ray AI JSON without leaking upstream error text, and records `upstream_auth_unavailable` in `record_api_key_usage`.
5. Valid key + streaming `POST /v1/chat/completions` injects `stream_options.include_usage`, streams SSE bytes, and calls `record_api_key_usage` with extracted token counts.

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run tests/proxy-route.test.ts`
Expected: FAIL (`@/app/v1/[...path]/route` not found).

- [ ] **Step 3: Implement `src/app/v1/[...path]/route.ts`**

- `export const runtime = 'edge';` and `export const dynamic = 'force-dynamic';`
- `OPTIONS` returns CORS headers (`Access-Control-Allow-Origin: *`, `Access-Control-Allow-Headers: Authorization, Content-Type, X-Api-Key`, `Access-Control-Allow-Methods: GET, POST, PUT, PATCH, DELETE, OPTIONS`).
- `handleProxy(request, context)`:
  1. Extract & validate `ray-` key -> hash -> fetch single row from `api_keys` -> `validateKeyRecord`.
  2. Read request body text for non-`GET`/`HEAD` methods; call `injectStreamUsageOption` for JSON bodies on `chat/completions` or `responses` (only inject `stream_options` on `chat/completions`).
  3. Fetch upstream with `prepareUpstreamHeaders`. Catch network failure -> record error log + return `502` neutral JSON.
  4. Check `maskUpstreamError(upstreamRes.status)` -> if non-null (`401`/`403`), record error log + return masked `503` JSON.
  5. If `upstreamRes.headers.get('content-type')?.includes('text/event-stream') && upstreamRes.body`: pipe through `createSseUsageTransformStream` and call `supabase.rpc('record_api_key_usage', ...)` on completion (using `next/server` `after` or awaiting in stream `flush()` so Edge worker stays alive until DB write completes!). Return `new Response(readable, { status: upstreamRes.status, headers })` with `content-type: text/event-stream; charset=utf-8`, `cache-control: no-cache, no-transform`, and CORS headers.
  6. Otherwise: read response bytes/JSON, extract usage if JSON, call `record_api_key_usage`, and return `Response` preserving upstream status and safe headers.

- [ ] **Step 4: Run test to verify it passes and commit**

Run: `npx vitest run tests/proxy-route.test.ts`
Expected: PASS (5 tests).
Commit: `feat: implement Edge /v1/[...path] OpenAI-compatible SSE proxy route`

---

### Task 5: Admin Auth, Key CRUD & Usage Logs API Routes

**Files:**
- Create: `src/app/api/admin/login/route.ts`, `src/app/api/admin/logout/route.ts`, `src/app/api/admin/keys/route.ts`, `src/app/api/admin/keys/[id]/route.ts`, `src/app/api/admin/logs/route.ts`
- Test: `tests/admin-api.test.ts`

**Interfaces:**
- Consumes: `getAdminConfig`, `constantTimeEqual`, `generateRayApiKey`, `hashApiKey`, `getSupabaseAdmin`, `requireAdminApiAuth`, `createAdminCookieHeader`, `clearAdminCookieHeader`.
- Produces:
  - `POST /api/admin/login` (`{ password }` -> `200` + `Set-Cookie` or `401`)
  - `POST /api/admin/logout` (`200` + clear `Set-Cookie`)
  - `GET /api/admin/keys` -> `{ keys: ApiKeyRow[], summary: { totalKeys, activeKeys, totalRequests, totalTokens } }`
  - `POST /api/admin/keys` (`{ name, notes?, maxRequests?, maxTokens?, expiresAt?, isActive? }`) -> `201` `{ key: ApiKeyRow, rawKey: string }`
  - `PATCH /api/admin/keys/[id]` (`{ action?: 'update' | 'reset_usage' | 'regenerate', name?, notes?, isActive?, maxRequests?, maxTokens?, expiresAt? }`) -> `200` `{ key: ApiKeyRow, rawKey?: string }`
  - `DELETE /api/admin/keys/[id]` -> `200` `{ deleted: true }`
  - `GET /api/admin/logs?apiKeyId=<uuid>&limit=<n>` -> `{ logs: UsageLogWithKeyName[] }`

- [ ] **Step 1: Write the failing test for admin login, CRUD, reset/regenerate, and auth guard**

Test with mocked Supabase client and `ADMIN_PASSWORD`/`ADMIN_SESSION_SECRET`:
1. `GET /api/admin/keys` without cookie returns `401`.
2. `POST /api/admin/login` rejects wrong password (`401`) and accepts right password (`200` with `Set-Cookie: ray_admin_session=...; HttpOnly`).
3. `POST /api/admin/keys` with valid admin cookie generates `ray-...` key, inserts hashed key (not rawKey) into Supabase, returns `201` with `rawKey`.
4. `PATCH /api/admin/keys/[id]` handles `isActive` toggle, quota/expiry update, `reset_usage` RPC, and `regenerate` (new `ray-...` hash + returns new `rawKey`).
5. `DELETE /api/admin/keys/[id]` deletes key; `GET /api/admin/logs` filters by `apiKeyId` when provided.

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run tests/admin-api.test.ts`
Expected: FAIL (route modules missing).

- [ ] **Step 3: Implement all 5 admin API route files**

Validate request inputs explicitly (non-empty `name`, non-negative integer or `null` for `maxRequests`/`maxTokens`, valid ISO date or `null` for `expiresAt`), return consistent `{ error: string }` JSON on `400`/`401`/`404`/`500`, and enforce `requireAdminApiAuth(request)` on every route except `/api/admin/login` and `/api/admin/logout`.

- [ ] **Step 4: Run test to verify it passes and commit**

Run: `npx vitest run tests/admin-api.test.ts`
Expected: PASS (5 tests).
Commit: `feat: add admin authentication, key CRUD, and usage log APIs`

---

### Task 6: Clean Light SaaS Buyer Documentation Website (`/`)

**Files:**
- Create: `src/app/layout.tsx`, `src/app/globals.css`, `src/components/Navbar.tsx`, `src/components/CodeTabs.tsx`, `src/app/page.tsx`
- Test: `tests/docs-ui.test.ts`

**Interfaces:**
- Consumes: Next.js App Router, Tailwind CSS v4, `lucide-react`.
- Produces: Public `/` documentation page with Clean Light SaaS styling (`#ffffff` / `#f8fafc` surfaces, blue/indigo accent), dynamic Base URL (`${origin}/v1`), one-click copy buttons, and tabbed examples for `opencode.json`, `curl`, and `PowerShell` (`Invoke-RestMethod` + `curl.exe` streaming).

- [ ] **Step 1: Write the failing test verifying docs snippets & zero upstream leak**

```ts
// tests/docs-ui.test.ts
import { describe, it, expect } from 'vitest';
import { buildDocSnippets } from '@/components/CodeTabs';

describe('Ray AI buyer documentation snippets', () => {
  it('generates opencode.json, curl, and PowerShell snippets with ray- placeholder and no upstream URL', () => {
    const snippets = buildDocSnippets('https://ray.geraikita.com');
    expect(snippets.baseUrl).toBe('https://ray.geraikita.com/v1');
    expect(snippets.opencode).toContain('"baseURL": "https://ray.geraikita.com/v1"');
    expect(snippets.opencode).toContain('ray-YOUR_API_KEY');
    expect(snippets.curl).toContain('https://ray.geraikita.com/v1/chat/completions');
    expect(snippets.powershell).toContain('Invoke-RestMethod');
    expect(JSON.stringify(snippets)).not.toContain('ai.geraikita.com');
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run tests/docs-ui.test.ts`
Expected: FAIL (`@/components/CodeTabs` not found).

- [ ] **Step 3: Implement `layout.tsx`, `globals.css`, `Navbar.tsx`, `CodeTabs.tsx`, and `page.tsx`**

- `src/app/layout.tsx` & `globals.css`: Clean Light SaaS typography (`Plus Jakarta Sans` / `Inter` + `JetBrains Mono`), white `#ffffff` & soft slate `#f8fafc` surfaces, crisp `1px` borders (`border-slate-200`), vibrant blue-600 primary accents.
- `src/components/Navbar.tsx`: **Ray AI** (`by Geraikita`) logo mark, links to `Panduan` (`/`), `Endpoint`, and `Admin` (`/admin`).
- `src/components/CodeTabs.tsx`: Export pure `buildDocSnippets(origin)` and client component with `origin` detection (`window.location.origin`, fallback placeholder when SSR), interactive tabs (`OpenCode (opencode.json)`, `cURL`, `PowerShell`), and copy-to-clipboard state feedback.
- `src/app/page.tsx`: Hero with Base URL box + copy button, 3-step quickstart (`Dapatkan Key ray-...`, `Pasang Base URL`, `Mulai Pakai`), `CodeTabs`, supported endpoints (`/v1/models`, `/v1/chat/completions`, `/v1/responses`, `/v1/embeddings`), and concise buyer FAQ.

- [ ] **Step 4: Run test to verify it passes and commit**

Run: `npx vitest run tests/docs-ui.test.ts`
Expected: PASS (1 test).
Commit: `feat: build Clean Light SaaS Ray AI buyer documentation portal`

---

### Task 7: Admin Login & Dashboard UI (`/admin/login` & `/admin`)

**Files:**
- Create: `src/app/admin/login/page.tsx`, `src/app/admin/page.tsx`, `src/components/AdminDashboard.tsx`, `src/components/KeyFormModal.tsx`, `src/components/CreatedKeyModal.tsx`, `src/components/UsageLogsPanel.tsx`, `README.md`
- Test: `tests/admin-ui-helpers.test.ts`

**Interfaces:**
- Consumes: `isAdminAuthenticated` (`src/lib/admin-auth.ts`), `ApiKeyRow`/`UsageLogRow` (`src/lib/supabase.ts`), and `/api/admin/*` endpoints.
- Produces: Protected `/admin` dashboard (server-side redirect to `/admin/login` when unauthenticated), full CRUD modals, one-time raw key modal, quota reset & regenerate actions, usage summary cards, filterable request/token logs, and `README.md` deployment guide.

- [ ] **Step 1: Write the failing test for key status derivation and quota formatting helpers**

Test pure helper `deriveKeyStatus(key: ApiKeyRow, now?: Date)` returning `'active' | 'disabled' | 'expired' | 'quota_exceeded'` and `formatQuotaProgress(used, max)` used by `AdminDashboard.tsx`.

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run tests/admin-ui-helpers.test.ts`
Expected: FAIL.

- [ ] **Step 3: Implement `/admin/login`, `/admin`, Dashboard components, and `README.md`**

- `src/app/admin/login/page.tsx`: Clean Light SaaS centered login card posting to `/api/admin/login` and redirecting to `/admin`.
- `src/app/admin/page.tsx`: Server Component checking session cookie; redirects to `/admin/login` if unauthenticated, otherwise renders `AdminDashboard`.
- `src/components/AdminDashboard.tsx`:
  - Header with **Ray AI Admin**, `Logout` button, and `+ Buat Key Baru` CTA.
  - 4 Summary Cards: Total Keys, Active Keys, Total Requests, Total Tokens.
  - Search & status filter bar + responsive Keys Table (`Nama Pembeli`, `Key`, `Status`, `Request`, `Token`, `Masa Aktif`, `Terakhir Dipakai`, `Aksi`: Toggle, Edit, Reset Kuota, Regenerate, Filter Log, Hapus).
- `src/components/KeyFormModal.tsx`: Create/Edit modal for `name`, `notes`, optional `maxRequests`, optional `maxTokens`, optional `expiresAt` (`datetime-local` or date), and `isActive`.
- `src/components/CreatedKeyModal.tsx`: Displays newly created/regenerated `ray-...` key once with copy button and clear warning.
- `src/components/UsageLogsPanel.tsx`: Filterable logs table showing timestamp, buyer key name/prefix, method + path, model, stream badge, HTTP status, token breakdown, and latency (`ms`).
- `README.md`: Step-by-step instructions for Supabase SQL setup, local `.env.local` dev, and Vercel deployment.

- [ ] **Step 4: Run full verification (Vitest, TypeScript check, Next.js production build) and commit**

Run:
- `npx vitest run`
- `npx tsc --noEmit`
- `npm run build`
Expected: All tests pass, zero TypeScript errors, production build succeeds cleanly.
Commit: `feat: build Ray AI admin dashboard, login UI, and deployment README`

---

## Self-Review Checklist (Verified)

- **Spec coverage:** Every requirement in `docs/superpowers/specs/2026-12-02-ray-ai-gateway-design.md` maps directly to a task: Supabase schema & RLS (Task 1), Edge-safe crypto & admin session (Task 2), key validation/masking/SSE usage parser (Task 3), Edge `/v1/[...path]` proxy (Task 4), admin login/CRUD/logs APIs (Task 5), Clean Light SaaS buyer docs `/` (Task 6), Admin dashboard `/admin` + `/admin/login` + README (Task 7).
- **Type consistency:** `hashApiKey`, `generateRayApiKey`, `ApiKeyRow`, `UsageLogRow`, `validateKeyRecord`, `record_api_key_usage`, and `ADMIN_SESSION_COOKIE` match across Tasks 1–7.
- **Review Focus coverage:** All 5 failure modes have dedicated tests in Task 3 & Task 4.
