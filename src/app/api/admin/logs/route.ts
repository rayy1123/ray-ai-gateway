import { NextResponse } from 'next/server';
import { requireAdminApiAuth } from '@/lib/admin-auth';
import { getSupabaseAdmin } from '@/lib/supabase';

export async function GET(request: Request): Promise<Response> {
  const unauthorized = await requireAdminApiAuth(request);
  if (unauthorized) return unauthorized;

  const url = new URL(request.url);
  const apiKeyId = url.searchParams.get('apiKeyId')?.trim() || '';
  const rawLimit = Number(url.searchParams.get('limit') ?? '50');
  const limit = Number.isFinite(rawLimit)
    ? Math.min(Math.max(Math.floor(rawLimit), 1), 200)
    : 50;

  try {
    const supabase = getSupabaseAdmin();
    const baseQuery = supabase
      .from('usage_logs')
      .select(
        'id, api_key_id, method, path, model, is_stream, status_code, prompt_tokens, completion_tokens, total_tokens, latency_ms, error_code, created_at, api_keys(name, key_prefix)'
      )
      .order('created_at', { ascending: false })
      .limit(limit);

    const { data, error } = apiKeyId
      ? await baseQuery.eq('api_key_id', apiKeyId)
      : await baseQuery;

    if (error) {
      return NextResponse.json({ error: 'Gagal mengambil log pemakaian.' }, { status: 500 });
    }

    return NextResponse.json({ logs: data ?? [] });
  } catch {
    return NextResponse.json({ error: 'Terjadi kesalahan server.' }, { status: 500 });
  }
}
