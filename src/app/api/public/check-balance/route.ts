import { NextResponse } from 'next/server';
import { hashApiKey } from '@/lib/crypto';
import { deriveKeyStatus } from '@/lib/key-status';
import { getSupabaseAdmin, type ApiKeyRow } from '@/lib/supabase';

export async function POST(request: Request): Promise<Response> {
  let body: { apiKey?: unknown };
  try {
    body = (await request.json()) as { apiKey?: unknown };
  } catch {
    return NextResponse.json({ error: 'Payload JSON tidak valid.' }, { status: 400 });
  }

  const rawKey = typeof body.apiKey === 'string' ? body.apiKey.trim() : '';
  if (!rawKey || !rawKey.startsWith('ray-')) {
    return NextResponse.json(
      { error: 'Masukkan API key Ray AI yang valid (berawalan ray-).' },
      { status: 400 }
    );
  }

  try {
    const keyHash = await hashApiKey(rawKey);
    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from('api_keys')
      .select(
        'id, name, key_prefix, is_active, expires_at, max_requests, max_tokens, used_requests, used_prompt_tokens, used_completion_tokens, used_total_tokens, last_used_at, created_at'
      )
      .eq('key_hash', keyHash)
      .maybeSingle();

    if (error) {
      return NextResponse.json({ error: 'Gagal memeriksa saldo key.' }, { status: 500 });
    }
    if (!data) {
      return NextResponse.json({ error: 'API key tidak ditemukan.' }, { status: 404 });
    }

    const row = data as Pick<
      ApiKeyRow,
      | 'id'
      | 'name'
      | 'key_prefix'
      | 'is_active'
      | 'expires_at'
      | 'max_requests'
      | 'max_tokens'
      | 'used_requests'
      | 'used_prompt_tokens'
      | 'used_completion_tokens'
      | 'used_total_tokens'
      | 'last_used_at'
      | 'created_at'
    >;

    const status = deriveKeyStatus(row);
    const remainingRequests =
      row.max_requests === null ? null : Math.max(0, row.max_requests - row.used_requests);
    const remainingTokens =
      row.max_tokens === null ? null : Math.max(0, row.max_tokens - row.used_total_tokens);

    return NextResponse.json({
      name: row.name,
      keyPrefix: row.key_prefix,
      status,
      usedRequests: row.used_requests,
      maxRequests: row.max_requests,
      remainingRequests,
      usedPromptTokens: row.used_prompt_tokens,
      usedCompletionTokens: row.used_completion_tokens,
      usedTotalTokens: row.used_total_tokens,
      maxTokens: row.max_tokens,
      remainingTokens,
      expiresAt: row.expires_at,
      lastUsedAt: row.last_used_at,
    });
  } catch {
    return NextResponse.json({ error: 'Terjadi kesalahan server.' }, { status: 500 });
  }
}
