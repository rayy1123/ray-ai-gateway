import { getSessionSecret, getUpstreamConfig } from '@/lib/env';
import { decryptSecret, hashApiKey } from '@/lib/crypto';
import { getSupabaseAdmin, type ApiKeyRow } from '@/lib/supabase';
import {
  CORS_HEADERS,
  buildUpstreamUrl,
  createTrackedSseStream,
  extractBearerKey,
  extractUsageFromObject,
  injectStreamUsageOption,
  maskUpstreamError,
  openAiErrorResponse,
  prepareUpstreamHeaders,
  sanitizeUpstreamBrandText,
  validateKeyRecord,
} from '@/lib/proxy';

export const runtime = 'edge';
export const dynamic = 'force-dynamic';

type RouteContext = {
  params: Promise<{ path: string[] }> | { path: string[] };
};

const SAFE_RESPONSE_HEADERS = new Set([
  'content-type',
  'cache-control',
  'retry-after',
  'openai-version',
  'openai-processing-ms',
  'x-request-id',
]);

function copySafeResponseHeaders(upstreamHeaders: Headers): Headers {
  const out = new Headers();
  upstreamHeaders.forEach((value, key) => {
    const lower = key.toLowerCase();
    if (SAFE_RESPONSE_HEADERS.has(lower) || lower.startsWith('x-ratelimit-')) {
      out.set(key, value);
    }
  });
  for (const [k, v] of Object.entries(CORS_HEADERS)) {
    out.set(k, v);
  }
  return out;
}

async function recordUsageSafe(params: {
  apiKeyId: string;
  method: string;
  path: string;
  model: string | null;
  isStream: boolean;
  statusCode: number;
  promptTokens?: number;
  completionTokens?: number;
  totalTokens?: number;
  latencyMs: number;
  errorCode?: string | null;
}): Promise<void> {
  try {
    const supabase = getSupabaseAdmin();
    await supabase.rpc('record_api_key_usage', {
      p_api_key_id: params.apiKeyId,
      p_method: params.method,
      p_path: params.path,
      p_model: params.model,
      p_is_stream: params.isStream,
      p_status_code: params.statusCode,
      p_prompt_tokens: params.promptTokens ?? 0,
      p_completion_tokens: params.completionTokens ?? 0,
      p_total_tokens: params.totalTokens ?? 0,
      p_latency_ms: params.latencyMs,
      p_error_code: params.errorCode ?? null,
    });
  } catch {
    // Do not fail buyer API response if usage logging encounters transient DB issues
  }
}

export async function OPTIONS(): Promise<Response> {
  return new Response(null, {
    status: 204,
    headers: CORS_HEADERS,
  });
}

async function handleProxy(request: Request, context: RouteContext): Promise<Response> {
  const startedAt = Date.now();
  const rawKey = extractBearerKey(request.headers);
  if (!rawKey) {
    return openAiErrorResponse(
      401,
      'API key Ray AI tidak ditemukan atau formatnya salah. Gunakan key berawalan ray-.',
      'invalid_request_error',
      'invalid_api_key'
    );
  }

  let keyRecord: ApiKeyRow | null = null;
  try {
    const keyHash = await hashApiKey(rawKey);
    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from('api_keys')
      .select('*')
      .eq('key_hash', keyHash)
      .maybeSingle();

    if (error) {
      return openAiErrorResponse(
        503,
        'Layanan Ray AI sedang mengalami gangguan sementara. Silakan coba lagi.',
        'service_unavailable_error',
        'gateway_storage_error'
      );
    }
    keyRecord = data as ApiKeyRow | null;
  } catch {
    return openAiErrorResponse(
      503,
      'Layanan Ray AI sedang mengalami gangguan sementara. Silakan coba lagi.',
      'service_unavailable_error',
      'gateway_storage_error'
    );
  }

  const validation = validateKeyRecord(keyRecord);
  if (!validation.ok) {
    return openAiErrorResponse(
      validation.status,
      validation.message,
      validation.type,
      validation.code
    );
  }

  const resolvedParams = await context.params;
  const pathSegments = resolvedParams.path ?? [];
  const gatewayPath = `/v1/${pathSegments.join('/')}`;
  const reqUrl = new URL(request.url);

  if (request.method === 'GET' && pathSegments.length === 1 && pathSegments[0] === 'balance') {
    const k = validation.key;
    const remainingRequests =
      k.max_requests === null ? null : Math.max(0, k.max_requests - k.used_requests);
    const remainingTokens =
      k.max_tokens === null ? null : Math.max(0, k.max_tokens - k.used_total_tokens);
    return new Response(
      JSON.stringify({
        object: 'ray.balance',
        key_prefix: k.key_prefix,
        name: k.name,
        status: 'active',
        expires_at: k.expires_at,
        requests: {
          used: k.used_requests,
          max: k.max_requests,
          remaining: remainingRequests,
        },
        tokens: {
          used: k.used_total_tokens,
          max: k.max_tokens,
          remaining: remainingTokens,
        },
      }),
      {
        status: 200,
        headers: {
          'Content-Type': 'application/json; charset=utf-8',
          ...CORS_HEADERS,
        },
      }
    );
  }

  let upstreamBaseUrl: string;
  let upstreamApiKey: string | null = null;
  try {
    const cfg = getUpstreamConfig();
    upstreamBaseUrl = cfg.baseUrl;
    if (validation.key.upstream_key_encrypted) {
      upstreamApiKey = await decryptSecret(
        validation.key.upstream_key_encrypted,
        getSessionSecret()
      );
    } else {
      upstreamApiKey = cfg.apiKey;
    }
  } catch {
    return openAiErrorResponse(
      503,
      'Layanan Ray AI belum siap menerima permintaan. Silakan hubungi tim support Ray AI.',
      'service_unavailable_error',
      'gateway_misconfigured'
    );
  }

  if (!upstreamApiKey) {
    return openAiErrorResponse(
      503,
      'API key Anda belum terhubung ke layanan model. Silakan hubungi tim support Ray AI.',
      'service_unavailable_error',
      'gateway_misconfigured'
    );
  }

  const upstreamUrl = buildUpstreamUrl(upstreamBaseUrl, pathSegments, reqUrl.search);
  const upstreamHeaders = prepareUpstreamHeaders(request.headers, upstreamApiKey);

  let requestBody: BodyInit | undefined;
  let isStream = false;
  let requestModel: string | null = null;

  if (request.method !== 'GET' && request.method !== 'HEAD') {
    const contentType = request.headers.get('content-type') ?? '';
    if (contentType.toLowerCase().includes('application/json')) {
      const rawBody = await request.text();
      const injected = injectStreamUsageOption(rawBody, pathSegments.join('/'));
      requestBody = injected.bodyText;
      isStream = injected.isStream;
      requestModel = injected.model;
    } else {
      requestBody = await request.arrayBuffer();
    }
  }

  let upstreamResponse: Response;
  try {
    upstreamResponse = await fetch(upstreamUrl, {
      method: request.method,
      headers: upstreamHeaders,
      body: requestBody,
      signal: request.signal,
    });
  } catch {
    const latencyMs = Date.now() - startedAt;
    await recordUsageSafe({
      apiKeyId: validation.key.id,
      method: request.method,
      path: gatewayPath,
      model: requestModel,
      isStream,
      statusCode: 502,
      latencyMs,
      errorCode: 'upstream_network_error',
    });
    return openAiErrorResponse(
      502,
      'Layanan Ray AI sedang tidak dapat dihubungi. Silakan coba beberapa saat lagi.',
      'api_error',
      'upstream_network_error'
    );
  }

  const masked = maskUpstreamError(upstreamResponse.status);
  if (masked) {
    const latencyMs = Date.now() - startedAt;
    await recordUsageSafe({
      apiKeyId: validation.key.id,
      method: request.method,
      path: gatewayPath,
      model: requestModel,
      isStream,
      statusCode: masked.status,
      latencyMs,
      errorCode: masked.code,
    });
    return openAiErrorResponse(masked.status, masked.message, masked.type, masked.code);
  }

  const upstreamContentType = upstreamResponse.headers.get('content-type') ?? '';
  if (upstreamContentType.toLowerCase().includes('text/event-stream') && upstreamResponse.body) {
    const trackedStream = createTrackedSseStream(upstreamResponse.body, async (stats) => {
      await recordUsageSafe({
        apiKeyId: validation.key.id,
        method: request.method,
        path: gatewayPath,
        model: stats.model ?? requestModel,
        isStream: true,
        statusCode: upstreamResponse.status,
        promptTokens: stats.promptTokens,
        completionTokens: stats.completionTokens,
        totalTokens: stats.totalTokens,
        latencyMs: Date.now() - startedAt,
      });
    });

    const responseHeaders = copySafeResponseHeaders(upstreamResponse.headers);
    responseHeaders.set('Content-Type', 'text/event-stream; charset=utf-8');
    responseHeaders.set('Cache-Control', 'no-cache, no-transform');

    return new Response(trackedStream, {
      status: upstreamResponse.status,
      headers: responseHeaders,
    });
  }

  const responseHeaders = copySafeResponseHeaders(upstreamResponse.headers);
  const rawBytes = await upstreamResponse.arrayBuffer();
  const latencyMs = Date.now() - startedAt;

  let extractedModel = requestModel;
  let promptTokens = 0;
  let completionTokens = 0;
  let totalTokens = 0;

  if (upstreamContentType.toLowerCase().includes('application/json')) {
    try {
      const jsonText = new TextDecoder().decode(rawBytes);
      const parsed = JSON.parse(jsonText) as unknown;
      const usage = extractUsageFromObject(parsed);
      if (usage) {
        extractedModel = usage.model ?? extractedModel;
        promptTokens = usage.promptTokens;
        completionTokens = usage.completionTokens;
        totalTokens = usage.totalTokens;
      }
    } catch {
      // Non-standard JSON; forward raw bytes untouched
    }
  }

  await recordUsageSafe({
    apiKeyId: validation.key.id,
    method: request.method,
    path: gatewayPath,
    model: extractedModel,
    isStream,
    statusCode: upstreamResponse.status,
    promptTokens,
    completionTokens,
    totalTokens,
    latencyMs,
    errorCode: upstreamResponse.ok ? null : `upstream_status_${upstreamResponse.status}`,
  });

  let responseBodyBytes: ArrayBuffer | Uint8Array = rawBytes;
  if (!upstreamResponse.ok && upstreamContentType.toLowerCase().includes('application/json')) {
    try {
      const sanitizedText = sanitizeUpstreamBrandText(new TextDecoder().decode(rawBytes));
      responseBodyBytes = new TextEncoder().encode(sanitizedText);
    } catch {
      responseBodyBytes = rawBytes;
    }
  }

  return new Response(responseBodyBytes as BodyInit, {
    status: upstreamResponse.status,
    headers: responseHeaders,
  });
}

export async function GET(request: Request, context: RouteContext): Promise<Response> {
  return handleProxy(request, context);
}

export async function POST(request: Request, context: RouteContext): Promise<Response> {
  return handleProxy(request, context);
}

export async function PUT(request: Request, context: RouteContext): Promise<Response> {
  return handleProxy(request, context);
}

export async function PATCH(request: Request, context: RouteContext): Promise<Response> {
  return handleProxy(request, context);
}

export async function DELETE(request: Request, context: RouteContext): Promise<Response> {
  return handleProxy(request, context);
}
