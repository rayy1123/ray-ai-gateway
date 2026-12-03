import { NextResponse } from 'next/server';
import { requireAdminApiAuth } from '@/lib/admin-auth';
import { getSupabaseAdmin } from '@/lib/supabase';

export async function GET(request: Request): Promise<Response> {
  const unauthorized = await requireAdminApiAuth(request);
  if (unauthorized) return unauthorized;

  try {
    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from('topup_orders')
      .select(
        'id, customer_id, package_name, amount_idr, sender_name, notes, status, admin_note, created_at, updated_at, customers(name, email, balance_idr)'
      )
      .order('created_at', { ascending: false })
      .limit(100);

    if (error) {
      return NextResponse.json({ error: 'Gagal mengambil daftar top up.' }, { status: 500 });
    }
    return NextResponse.json({ orders: data ?? [] });
  } catch {
    return NextResponse.json({ error: 'Terjadi kesalahan server.' }, { status: 500 });
  }
}
