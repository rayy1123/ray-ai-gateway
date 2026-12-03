import { NextResponse } from 'next/server';
import { requireCustomerApiAuth } from '@/lib/admin-auth';
import { getSupabaseAdmin } from '@/lib/supabase';

const CUSTOMER_KEY_COLUMNS =
  'id, name, notes, key_prefix, is_active, expires_at, max_requests, max_tokens, used_requests, used_prompt_tokens, used_completion_tokens, used_total_tokens, last_used_at, created_at, updated_at';

export async function GET(request: Request): Promise<Response> {
  const auth = await requireCustomerApiAuth(request);
  if (!auth.ok) return auth.response;

  try {
    const supabase = getSupabaseAdmin();
    const [customerRes, keysRes, topupsRes] = await Promise.all([
      supabase
        .from('customers')
        .select('id, name, email, balance_idr, created_at')
        .eq('id', auth.session.customerId)
        .maybeSingle(),
      supabase
        .from('api_keys')
        .select(CUSTOMER_KEY_COLUMNS)
        .eq('customer_id', auth.session.customerId)
        .order('created_at', { ascending: false }),
      supabase
        .from('topup_orders')
        .select('id, package_name, amount_idr, sender_name, notes, status, admin_note, created_at')
        .eq('customer_id', auth.session.customerId)
        .order('created_at', { ascending: false })
        .limit(30),
    ]);

    if (customerRes.error || !customerRes.data) {
      return NextResponse.json({ error: 'Akun tidak ditemukan.' }, { status: 404 });
    }

    return NextResponse.json({
      customer: customerRes.data,
      keys: keysRes.data ?? [],
      topups: topupsRes.data ?? [],
    });
  } catch {
    return NextResponse.json({ error: 'Terjadi kesalahan server.' }, { status: 500 });
  }
}
