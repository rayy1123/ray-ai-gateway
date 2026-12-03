import { NextResponse } from 'next/server';
import { requireAdminApiAuth } from '@/lib/admin-auth';
import { getSupabaseAdmin } from '@/lib/supabase';

type RouteContext = {
  params: Promise<{ id: string }> | { id: string };
};

export async function PATCH(request: Request, context: RouteContext): Promise<Response> {
  const unauthorized = await requireAdminApiAuth(request);
  if (unauthorized) return unauthorized;

  const { id } = await context.params;
  if (!id) {
    return NextResponse.json({ error: 'ID order tidak valid.' }, { status: 400 });
  }

  let body: { action?: unknown; adminNote?: unknown };
  try {
    body = (await request.json()) as { action?: unknown; adminNote?: unknown };
  } catch {
    return NextResponse.json({ error: 'Payload JSON tidak valid.' }, { status: 400 });
  }

  const action = body.action;
  const adminNote =
    typeof body.adminNote === 'string' && body.adminNote.trim() ? body.adminNote.trim() : null;

  if (action !== 'approve' && action !== 'reject') {
    return NextResponse.json({ error: 'Aksi harus approve atau reject.' }, { status: 400 });
  }

  const supabase = getSupabaseAdmin();
  try {
    if (action === 'approve') {
      const { data, error } = await supabase.rpc('approve_topup_order', {
        p_order_id: id,
        p_admin_note: adminNote,
      });
      if (error) {
        return NextResponse.json({ error: 'Gagal menyetujui top up.' }, { status: 500 });
      }
      const order = Array.isArray(data) ? data[0] : data;
      if (!order) {
        return NextResponse.json(
          { error: 'Order tidak ditemukan atau sudah diproses.' },
          { status: 404 }
        );
      }
      return NextResponse.json({ order });
    }

    const { data, error } = await supabase
      .from('topup_orders')
      .update({
        status: 'rejected',
        admin_note: adminNote,
        updated_at: new Date().toISOString(),
      })
      .eq('id', id)
      .eq('status', 'pending')
      .select('*')
      .single();

    if (error || !data) {
      return NextResponse.json(
        { error: 'Order tidak ditemukan atau sudah diproses.' },
        { status: 404 }
      );
    }

    return NextResponse.json({ order: data });
  } catch {
    return NextResponse.json({ error: 'Terjadi kesalahan server.' }, { status: 500 });
  }
}
