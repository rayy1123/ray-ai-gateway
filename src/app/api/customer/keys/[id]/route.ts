import { NextResponse } from 'next/server';
import { requireCustomerApiAuth } from '@/lib/admin-auth';
import { generateRayApiKey, hashApiKey } from '@/lib/crypto';
import { getSupabaseAdmin } from '@/lib/supabase';

const CUSTOMER_KEY_COLUMNS =
  'id, name, notes, key_prefix, is_active, expires_at, max_requests, max_tokens, used_requests, used_prompt_tokens, used_completion_tokens, used_total_tokens, last_used_at, created_at, updated_at';

type RouteContext = {
  params: Promise<{ id: string }> | { id: string };
};

export async function PATCH(request: Request, context: RouteContext): Promise<Response> {
  const auth = await requireCustomerApiAuth(request);
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  if (!id) {
    return NextResponse.json({ error: 'ID key tidak valid.' }, { status: 400 });
  }

  let body: { action?: unknown; isActive?: unknown; name?: unknown };
  try {
    body = (await request.json()) as { action?: unknown; isActive?: unknown; name?: unknown };
  } catch {
    return NextResponse.json({ error: 'Payload JSON tidak valid.' }, { status: 400 });
  }

  const supabase = getSupabaseAdmin();
  try {
    if (body.action === 'regenerate') {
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
        .eq('customer_id', auth.session.customerId)
        .select(CUSTOMER_KEY_COLUMNS)
        .single();

      if (error || !data) {
        return NextResponse.json({ error: 'API key tidak ditemukan.' }, { status: 404 });
      }
      return NextResponse.json({ key: data, rawKey });
    }

    const updates: Record<string, unknown> = { updated_at: new Date().toISOString() };
    if (typeof body.isActive === 'boolean') {
      updates.is_active = body.isActive;
    }
    if (typeof body.name === 'string' && body.name.trim()) {
      updates.name = body.name.trim();
    }

    const { data, error } = await supabase
      .from('api_keys')
      .update(updates)
      .eq('id', id)
      .eq('customer_id', auth.session.customerId)
      .select(CUSTOMER_KEY_COLUMNS)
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
  const auth = await requireCustomerApiAuth(request);
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  if (!id) {
    return NextResponse.json({ error: 'ID key tidak valid.' }, { status: 400 });
  }

  try {
    const supabase = getSupabaseAdmin();
    const { error } = await supabase
      .from('api_keys')
      .delete()
      .eq('id', id)
      .eq('customer_id', auth.session.customerId);

    if (error) {
      return NextResponse.json({ error: 'Gagal menghapus key.' }, { status: 500 });
    }
    return NextResponse.json({ deleted: true });
  } catch {
    return NextResponse.json({ error: 'Terjadi kesalahan server.' }, { status: 500 });
  }
}
