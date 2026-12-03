import { NextResponse } from 'next/server';
import { requireAdminApiAuth } from '@/lib/admin-auth';
import {
  buildEncryptedUpstreamFields,
  parseOptionalExpiresAt,
  parseOptionalNonNegativeInt,
} from '@/lib/admin-validation';
import { generateRayApiKey, hashApiKey } from '@/lib/crypto';
import { getSupabaseAdmin, type ApiKeyRow } from '@/lib/supabase';

const PUBLIC_KEY_COLUMNS =
  'id, customer_id, name, notes, key_prefix, upstream_key_prefix, is_active, expires_at, max_requests, max_tokens, used_requests, used_prompt_tokens, used_completion_tokens, used_total_tokens, last_used_at, created_at, updated_at';

const ADMIN_KEY_SELECT = `${PUBLIC_KEY_COLUMNS}, customers(name, email)`;

export async function GET(request: Request): Promise<Response> {
  const unauthorized = await requireAdminApiAuth(request);
  if (unauthorized) return unauthorized;

  try {
    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from('api_keys')
      .select(ADMIN_KEY_SELECT)
      .order('created_at', { ascending: false });

    if (error) {
      return NextResponse.json({ error: 'Gagal mengambil daftar API key.' }, { status: 500 });
    }

    const keys = (data ?? []) as Omit<ApiKeyRow, 'key_hash'>[];
    const nowMs = Date.now();
    const activeKeys = keys.filter((k) => {
      if (!k.is_active) return false;
      if (k.expires_at && new Date(k.expires_at).getTime() <= nowMs) return false;
      return true;
    }).length;
    const totalRequests = keys.reduce((sum, k) => sum + Number(k.used_requests ?? 0), 0);
    const totalTokens = keys.reduce((sum, k) => sum + Number(k.used_total_tokens ?? 0), 0);

    return NextResponse.json({
      keys,
      summary: {
        totalKeys: keys.length,
        activeKeys,
        totalRequests,
        totalTokens,
      },
    });
  } catch {
    return NextResponse.json({ error: 'Terjadi kesalahan server.' }, { status: 500 });
  }
}

export async function POST(request: Request): Promise<Response> {
  const unauthorized = await requireAdminApiAuth(request);
  if (unauthorized) return unauthorized;

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: 'Payload JSON tidak valid.' }, { status: 400 });
  }

  const name = typeof body.name === 'string' ? body.name.trim() : '';
  if (!name) {
    return NextResponse.json({ error: 'Nama pembeli wajib diisi.' }, { status: 400 });
  }

  const notes = typeof body.notes === 'string' && body.notes.trim() ? body.notes.trim() : null;
  const isActive = typeof body.isActive === 'boolean' ? body.isActive : true;

  const maxRequests = parseOptionalNonNegativeInt(body.maxRequests, 'maxRequests');
  if (!maxRequests.ok) {
    return NextResponse.json({ error: maxRequests.error }, { status: 400 });
  }

  const maxTokens = parseOptionalNonNegativeInt(body.maxTokens, 'maxTokens');
  if (!maxTokens.ok) {
    return NextResponse.json({ error: maxTokens.error }, { status: 400 });
  }

  const expiresAt = parseOptionalExpiresAt(body.expiresAt);
  if (!expiresAt.ok) {
    return NextResponse.json({ error: expiresAt.error }, { status: 400 });
  }

  try {
    const { rawKey, keyPrefix } = generateRayApiKey();
    const keyHash = await hashApiKey(rawKey);
    const encryptedUpstream = await buildEncryptedUpstreamFields(body.upstreamApiKey);
    const supabase = getSupabaseAdmin();

    const { data, error } = await supabase
      .from('api_keys')
      .insert({
        name,
        notes,
        key_hash: keyHash,
        key_prefix: keyPrefix,
        ...(encryptedUpstream ?? {}),
        is_active: isActive,
        expires_at: expiresAt.value,
        max_requests: maxRequests.value,
        max_tokens: maxTokens.value,
      })
      .select(PUBLIC_KEY_COLUMNS)
      .single();

    if (error || !data) {
      return NextResponse.json({ error: 'Gagal menyimpan API key baru.' }, { status: 500 });
    }

    return NextResponse.json({ key: data, rawKey }, { status: 201 });
  } catch {
    return NextResponse.json({ error: 'Terjadi kesalahan server.' }, { status: 500 });
  }
}
