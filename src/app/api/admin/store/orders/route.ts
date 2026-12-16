import { NextResponse } from 'next/server';
import { requireAdminApiAuth } from '@/lib/admin-auth';
import { getSupabaseAdmin, type StoreOrderRow } from '@/lib/supabase';

export async function GET(request: Request): Promise<Response> {
  const unauthorized = await requireAdminApiAuth(request);
  if (unauthorized) return unauthorized;

  try {
    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from('store_orders')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(200);

    if (error) {
      return NextResponse.json({ error: 'Gagal mengambil daftar pesanan store.' }, { status: 500 });
    }

    const orders = (data ?? []) as StoreOrderRow[];
    const pendingCount = orders.filter((o) => o.status === 'awaiting_verification').length;
    const warrantyCount = orders.filter((o) => o.status === 'warranty_requested').length;
    const deliveredOrders = orders.filter(
      (o) => o.status === 'delivered' || o.status === 'warranty_resolved'
    );
    const totalRevenueIdr = deliveredOrders.reduce(
      (sum, o) => sum + Number(o.total_price_idr ?? 0),
      0
    );

    return NextResponse.json({
      orders,
      summary: {
        totalCount: orders.length,
        pendingCount,
        warrantyCount,
        deliveredCount: deliveredOrders.length,
        totalRevenueIdr,
      },
    });
  } catch {
    return NextResponse.json({ error: 'Terjadi kesalahan server.' }, { status: 500 });
  }
}
