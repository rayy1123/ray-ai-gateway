import { NextResponse } from 'next/server';
import { requireCustomerApiAuth } from '@/lib/admin-auth';
import { generateRayApiKey, hashApiKey } from '@/lib/crypto';
import { getSupabaseAdmin } from '@/lib/supabase';

const CUSTOMER_KEY_COLUMNS =
  'id, name, notes, key_prefix, is_active, expires_at, max_requests, max_tokens, used_requests, used_prompt_tokens, used_completion_tokens, used_total_tokens, last_used_at, created_at, updated_at';

export async function POST(request: Request): Promise<Response> {
  const auth = await requireCustomerApiAuth(request);
  if (!auth.ok) return auth.response;

  let body: { name?: unknown; notes?: unknown };
  try {
    body = (await request.json()) as { name?: unknown; notes?: unknown };
  } catch {
    return NextResponse.json({ error: 'Payload JSON tidak valid.' }, { status: 400 });
  }

  const name = typeof body.name === 'string' ? body.name.trim() : '';
  if (!name) {
    return NextResponse.json({ error: 'Nama API key wajib diisi.' }, { status: 400 });
  }

  const notes = typeof body.notes === 'string' && body.notes.trim() ? body.notes.trim() : null;

  try {
    const { rawKey, keyPrefix } = generateRayApiKey();
    const keyHash = await hashApiKey(rawKey);
    const supabase = getSupabaseAdmin();

    const { data, error } = await supabase
      .from('api_keys')
      .insert({
        customer_id: auth.session.customerId,
        name,
        notes,
        key_hash: keyHash,
        key_prefix: keyPrefix,
        is_active: true,
      })
      .select(CUSTOMER_KEY_COLUMNS)
      .single();

    if (error || !data) {
      return NextResponse.json({ error: 'Gagal membuat API key.' }, { status: 500 });
    }

    return NextResponse.json({ key: data, rawKey }, { status: 201 });
  } catch {
    return NextResponse.json({ error: 'Terjadi kesalahan server.' }, { status: 500 });
  }
}
