import { NextResponse } from 'next/server';
import { requireAdminApiAuth } from '@/lib/admin-auth';
import {
  buildEncryptedUpstreamFields,
  parseOptionalExpiresAt,
  parseOptionalNonNegativeInt,
} from '@/lib/admin-validation';
import { generateRayApiKey, hashApiKey } from '@/lib/crypto';
import { getSupabaseAdmin } from '@/lib/supabase';

const PUBLIC_KEY_COLUMNS =
  'id, name, notes, key_prefix, upstream_key_prefix, is_active, expires_at, max_requests, max_tokens, used_requests, used_prompt_tokens, used_completion_tokens, used_total_tokens, last_used_at, created_at, updated_at';

type RouteContext = {
  params: Promise<{ id: string }> | { id: string };
};

export async function PATCH(request: Request, context: RouteContext): Promise<Response> {
  const unauthorized = await requireAdminApiAuth(request);
  if (unauthorized) return unauthorized;

  const { id } = await context.params;
  if (!id) {
    return NextResponse.json({ error: 'ID API key tidak valid.' }, { status: 400 });
  }

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: 'Payload JSON tidak valid.' }, { status: 400 });
  }

  const supabase = getSupabaseAdmin();
  const action = typeof body.action === 'string' ? body.action : 'update';

  try {
    if (action === 'reset_usage') {
      const { data, error } = await supabase.rpc('reset_api_key_usage', {
        p_api_key_id: id,
      });
      if (error) {
        return NextResponse.json({ error: 'Gagal mereset kuota API key.' }, { status: 500 });
      }
      const row = Array.isArray(data) ? data[0] : data;
      if (!row) {
        return NextResponse.json({ error: 'API key tidak ditemukan.' }, { status: 404 });
      }
      const {
        key_hash: _omitHash,
        upstream_key_encrypted: _omitUpstream,
        ...safeRow
      } = row as Record<string, unknown>;
      void _omitHash;
      void _omitUpstream;
      return NextResponse.json({ key: safeRow });
    }

    if (action === 'regenerate') {
      const { rawKey, keyPrefix } = generateRayApiKey();
      const keyHash = await hashApiKey(rawKey);
      const { data, error } = await supabase
        .from('api_keys')
        .update({
          key_hash: keyHash,
          key_prefix: keyPrefix,
          updated_at: new Date().toISOString(),
        })
        .eq('id', id)
        .select(PUBLIC_KEY_COLUMNS)
        .single();

      if (error || !data) {
        return NextResponse.json({ error: 'Gagal memperbarui secret API key.' }, { status: 404 });
      }
      return NextResponse.json({ key: data, rawKey });
    }

    const updates: Record<string, unknown> = {
      updated_at: new Date().toISOString(),
    };

    if ('name' in body) {
      const name = typeof body.name === 'string' ? body.name.trim() : '';
      if (!name) {
        return NextResponse.json({ error: 'Nama pembeli tidak boleh kosong.' }, { status: 400 });
      }
      updates.name = name;
    }

    if ('notes' in body) {
      updates.notes =
        typeof body.notes === 'string' && body.notes.trim() ? body.notes.trim() : null;
    }

    if ('isActive' in body) {
      if (typeof body.isActive !== 'boolean') {
        return NextResponse.json({ error: 'isActive harus boolean.' }, { status: 400 });
      }
      updates.is_active = body.isActive;
    }

    if ('maxRequests' in body) {
      const parsed = parseOptionalNonNegativeInt(body.maxRequests, 'maxRequests');
      if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: 400 });
      updates.max_requests = parsed.value;
    }

    if ('maxTokens' in body) {
      const parsed = parseOptionalNonNegativeInt(body.maxTokens, 'maxTokens');
      if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: 400 });
      updates.max_tokens = parsed.value;
    }

    if ('expiresAt' in body) {
      const parsed = parseOptionalExpiresAt(body.expiresAt);
      if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: 400 });
      updates.expires_at = parsed.value;
    }

    if (body.clearUpstreamApiKey === true) {
      updates.upstream_key_encrypted = null;
      updates.upstream_key_prefix = null;
    } else if ('upstreamApiKey' in body) {
      const encryptedUpstream = await buildEncryptedUpstreamFields(body.upstreamApiKey);
      if (encryptedUpstream) {
        updates.upstream_key_encrypted = encryptedUpstream.upstream_key_encrypted;
        updates.upstream_key_prefix = encryptedUpstream.upstream_key_prefix;
      }
    }

    const { data, error } = await supabase
      .from('api_keys')
      .update(updates)
      .eq('id', id)
      .select(PUBLIC_KEY_COLUMNS)
      .single();

    if (error || !data) {
      return NextResponse.json({ error: 'API key tidak ditemukan.' }, { status: 404 });
    }

    return NextResponse.json({ key: data });
  } catch {
    return NextResponse.json({ error: 'Terjadi kesalahan server.' }, { status: 500 });
  }
}

export async function DELETE(request: Request, context: RouteContext): Promise<Response> {
  const unauthorized = await requireAdminApiAuth(request);
  if (unauthorized) return unauthorized;

  const { id } = await context.params;
  if (!id) {
    return NextResponse.json({ error: 'ID API key tidak valid.' }, { status: 400 });
  }

  try {
    const supabase = getSupabaseAdmin();
    const { error } = await supabase.from('api_keys').delete().eq('id', id);
    if (error) {
      return NextResponse.json({ error: 'Gagal menghapus API key.' }, { status: 500 });
    }
    return NextResponse.json({ deleted: true });
  } catch {
    return NextResponse.json({ error: 'Terjadi kesalahan server.' }, { status: 500 });
  }
}
