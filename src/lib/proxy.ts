import type { ApiKeyRow } from '@/lib/supabase';

export interface ProxyErrorDescriptor {
  status: number;
  type: string;
  code: string;
  message: string;
}

export type KeyValidationResult =
  | { ok: true; key: ApiKeyRow }
  | ({ ok: false } & ProxyErrorDescriptor);

export interface ExtractedUsage {
  model: string | null;
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
}

export const CORS_HEADERS: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, PUT, PATCH, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Authorization, Content-Type, X-Api-Key, OpenAI-Beta, x-stainless-os, x-stainless-lang, x-stainless-package-version, x-stainless-runtime, x-stainless-runtime-version, x-stainless-arch',
};

const STRIPPED_REQUEST_HEADERS = new Set([
  'host',
  'connection',
  'keep-alive',
  'proxy-authenticate',
  'proxy-authorization',
  'te',
  'trailers',
  'transfer-encoding',
  'upgrade',
  'content-length',
  'accept-encoding',
  'authorization',
  'x-api-key',
  'cookie',
]);

export function openAiErrorResponse(
  status: number,
  message: string,
  type: string,
  code: string
): Response {
  return new Response(
    JSON.stringify({
      error: {
        message,
        type,
        param: null,
        code,
      },
    }),
    {
      status,
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        ...CORS_HEADERS,
      },
    }
  );
}

export function extractBearerKey(headers: Headers): string | null {
  const auth = headers.get('authorization')?.trim();
  if (auth && /^bearer\s+/i.test(auth)) {
    const token = auth.replace(/^bearer\s+/i, '').trim();
    if (token.startsWith('ray-')) {
      return token;
    }
    return null;
  }

  const xApiKey = headers.get('x-api-key')?.trim();
  if (xApiKey && xApiKey.startsWith('ray-')) {
    return xApiKey;
  }
  return null;
}

export function validateKeyRecord(
  record: ApiKeyRow | null,
  now = new Date()
): KeyValidationResult {
  if (!record) {
    return {
      ok: false,
      status: 401,
      type: 'invalid_request_error',
      code: 'invalid_api_key',
      message: 'API key Ray AI tidak valid. Periksa kembali key ray-... Anda.',
    };
  }

  if (!record.is_active) {
    return {
      ok: false,
      status: 403,
      type: 'permission_error',
      code: 'key_disabled',
      message: 'API key Ray AI Anda sedang dinonaktifkan oleh admin.',
    };
  }

  if (record.expires_at) {
    const expiresMs = new Date(record.expires_at).getTime();
    if (Number.isFinite(expiresMs) && expiresMs <= now.getTime()) {
      return {
        ok: false,
        status: 403,
        type: 'permission_error',
        code: 'key_expired',
        message: 'Masa aktif API key Ray AI Anda telah berakhir.',
      };
    }
  }

  if (record.max_requests !== null && record.used_requests >= record.max_requests) {
    return {
      ok: false,
      status: 429,
      type: 'insufficient_quota',
      code: 'quota_exceeded',
      message: 'Kuota jumlah request API key Ray AI Anda telah habis.',
    };
  }

  if (record.max_tokens !== null && record.used_total_tokens >= record.max_tokens) {
    return {
      ok: false,
      status: 429,
      type: 'insufficient_quota',
      code: 'token_quota_exceeded',
      message: 'Kuota token API key Ray AI Anda telah habis.',
    };
  }

  return { ok: true, key: record };
}

export function buildUpstreamUrl(
  baseUrl: string,
  pathSegments: string[],
  search: string
): string {
  const cleanBase = baseUrl.replace(/\/+$/, '');
  const segments = pathSegments.map((s) => s.replace(/^\/+|\/+$/g, '')).filter(Boolean);
  if (cleanBase.endsWith('/v1') && segments[0] === 'v1') {
    segments.shift();
  }
  const suffix = segments.length > 0 ? `/${segments.join('/')}` : '';
  const query = search && search.startsWith('?') ? search : search ? `?${search}` : '';
  return `${cleanBase}${suffix}${query}`;
}

export function prepareUpstreamHeaders(
  incomingHeaders: Headers,
  upstreamApiKey: string
): Headers {
  const out = new Headers();
  incomingHeaders.forEach((value, key) => {
    const lower = key.toLowerCase();
    if (
      STRIPPED_REQUEST_HEADERS.has(lower) ||
      lower.startsWith('x-forwarded-') ||
      lower.startsWith('cf-') ||
      lower.startsWith('x-vercel-')
    ) {
      return;
    }
    out.set(key, value);
  });
  out.set('authorization', `Bearer ${upstreamApiKey}`);
  return out;
}

export function injectStreamUsageOption(
  bodyText: string,
  upstreamPath: string
): { bodyText: string; isStream: boolean; model: string | null } {
  if (!bodyText.trim()) {
    return { bodyText, isStream: false, model: null };
  }
  try {
    const parsed = JSON.parse(bodyText) as Record<string, unknown>;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return { bodyText, isStream: false, model: null };
    }
    const isStream = parsed.stream === true;
    const model = typeof parsed.model === 'string' ? parsed.model : null;
    const normalizedPath = upstreamPath.replace(/^\/+|\/+$/g, '');

    if (isStream && normalizedPath.endsWith('chat/completions')) {
      const existingOptions =
        parsed.stream_options &&
        typeof parsed.stream_options === 'object' &&
        !Array.isArray(parsed.stream_options)
          ? (parsed.stream_options as Record<string, unknown>)
          : {};
      parsed.stream_options = {
        ...existingOptions,
        include_usage: true,
      };
      return { bodyText: JSON.stringify(parsed), isStream, model };
    }

    return { bodyText, isStream, model };
  } catch {
    return { bodyText, isStream: false, model: null };
  }
}

export function maskUpstreamError(status: number): ProxyErrorDescriptor | null {
  if (status === 401 || status === 403) {
    return {
      status: 503,
      type: 'service_unavailable_error',
      code: 'upstream_auth_unavailable',
      message:
        'Layanan Ray AI sedang mengalami gangguan sementara. Silakan coba lagi atau hubungi tim support Ray AI.',
    };
  }
  if (status === 429) {
    return {
      status: 429,
      type: 'rate_limit_error',
      code: 'upstream_rate_limited',
      message: 'Server Ray AI sedang ramai. Mohon tunggu sebentar lalu coba lagi.',
    };
  }
  if (status >= 500) {
    return {
      status: status === 503 ? 503 : 502,
      type: 'api_error',
      code: 'upstream_unavailable',
      message:
        'Layanan Ray AI sedang mengalami gangguan sementara. Silakan coba beberapa saat lagi.',
    };
  }
  return null;
}

export function sanitizeUpstreamBrandText(text: string): string {
  return text
    .replace(/https?:\/\/(?:ai\.)?geraikita\.com/gi, 'https://ray-ai-gateway.vercel.app')
    .replace(/(?:ai\.)?geraikita\.com/gi, 'ray-ai-gateway.vercel.app')
    .replace(/\bgeraipoints?\b/gi, 'Ray-Point')
    .replace(/\bgeraikita\b/gi, 'Ray AI');
}

function toNonNegativeInt(value: unknown): number {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) {
    return 0;
  }
  return Math.floor(value);
}

export function extractUsageFromObject(payload: unknown): ExtractedUsage | null {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    return null;
  }
  const obj = payload as Record<string, unknown>;
  const nestedResponse =
    obj.response && typeof obj.response === 'object' && !Array.isArray(obj.response)
      ? (obj.response as Record<string, unknown>)
      : null;

  const model =
    typeof obj.model === 'string'
      ? obj.model
      : nestedResponse && typeof nestedResponse.model === 'string'
        ? nestedResponse.model
        : null;

  const usageRaw =
    obj.usage && typeof obj.usage === 'object' && !Array.isArray(obj.usage)
      ? (obj.usage as Record<string, unknown>)
      : nestedResponse &&
          nestedResponse.usage &&
          typeof nestedResponse.usage === 'object' &&
          !Array.isArray(nestedResponse.usage)
        ? (nestedResponse.usage as Record<string, unknown>)
        : null;

  if (!usageRaw) {
    return null;
  }

  const promptTokens = toNonNegativeInt(usageRaw.prompt_tokens ?? usageRaw.input_tokens);
  const completionTokens = toNonNegativeInt(
    usageRaw.completion_tokens ?? usageRaw.output_tokens
  );
  const totalTokens =
    usageRaw.total_tokens !== undefined
      ? toNonNegativeInt(usageRaw.total_tokens)
      : promptTokens + completionTokens;

  return {
    model,
    promptTokens,
    completionTokens,
    totalTokens,
  };
}

function createSseUsageTracker() {
  const decoder = new TextDecoder();
  let lineBuffer = '';
  let capturedModel: string | null = null;
  let promptTokens = 0;
  let completionTokens = 0;
  let totalTokens = 0;

  const processLine = (rawLine: string) => {
    const line = rawLine.trim();
    if (!line.startsWith('data:')) {
      return;
    }
    const jsonText = line.slice(5).trim();
    if (!jsonText || jsonText === '[DONE]') {
      return;
    }
    try {
      const parsed = JSON.parse(jsonText) as Record<string, unknown>;
      if (!capturedModel && typeof parsed.model === 'string') {
        capturedModel = parsed.model;
      }
      const usage = extractUsageFromObject(parsed);
      if (usage) {
        if (!capturedModel && usage.model) {
          capturedModel = usage.model;
        }
        promptTokens = usage.promptTokens;
        completionTokens = usage.completionTokens;
        totalTokens = usage.totalTokens;
      }
    } catch {
      // Ignore partial or non-JSON SSE data payloads
    }
  };

  return {
    push(chunk: Uint8Array) {
      lineBuffer += decoder.decode(chunk, { stream: true });
      const lines = lineBuffer.split('\n');
      lineBuffer = lines.pop() ?? '';
      for (const line of lines) {
        processLine(line);
      }
    },
    finish(): ExtractedUsage {
      lineBuffer += decoder.decode();
      if (lineBuffer.trim()) {
        for (const line of lineBuffer.split('\n')) {
          processLine(line);
        }
        lineBuffer = '';
      }
      return {
        model: capturedModel,
        promptTokens,
        completionTokens,
        totalTokens,
      };
    },
  };
}

export function createSseUsageTransformStream(
  onComplete: (stats: ExtractedUsage) => Promise<void> | void
): TransformStream<Uint8Array, Uint8Array> {
  const tracker = createSseUsageTracker();
  return new TransformStream<Uint8Array, Uint8Array>({
    transform(chunk, controller) {
      controller.enqueue(chunk);
      tracker.push(chunk);
    },
    async flush() {
      try {
        await onComplete(tracker.finish());
      } catch {
        // Usage logging errors must never break the buyer stream
      }
    },
  });
}

export function createTrackedSseStream(
  upstreamBody: ReadableStream<Uint8Array>,
  onComplete: (stats: ExtractedUsage) => Promise<void> | void
): ReadableStream<Uint8Array> {
  const tracker = createSseUsageTracker();
  const reader = upstreamBody.getReader();
  let finalized = false;

  const finalize = async () => {
    if (finalized) return;
    finalized = true;
    try {
      await onComplete(tracker.finish());
    } catch {
      // Usage logging errors must never break stream teardown
    }
  };

  return new ReadableStream<Uint8Array>({
    async pull(controller) {
      try {
        const { value, done } = await reader.read();
        if (done) {
          await finalize();
          controller.close();
          return;
        }
        if (value) {
          const decoded = new TextDecoder().decode(value);
          const safeChunk =
            decoded.toLowerCase().includes('geraikita') ||
            decoded.toLowerCase().includes('geraipoint')
              ? new TextEncoder().encode(sanitizeUpstreamBrandText(decoded))
              : value;
          controller.enqueue(safeChunk);
          tracker.push(safeChunk);
        }
      } catch (err) {
        await finalize();
        controller.error(err);
      }
    },
    async cancel(reason) {
      try {
        await reader.cancel(reason);
      } catch {
        // Ignore upstream reader cancel errors
      }
      await finalize();
    },
  });
}
