import { NextResponse } from 'next/server';
import { requireAdminApiAuth } from '@/lib/admin-auth';
import { getSupabaseAdmin, type StoreOrderRow, type StoreOrderStatus } from '@/lib/supabase';

const ALLOWED_STATUSES = new Set<StoreOrderStatus>([
  'awaiting_verification',
  'processing',
  'delivered',
  'rejected',
  'warranty_requested',
  'warranty_resolved',
]);

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function PATCH(request: Request, context: RouteContext): Promise<Response> {
  const unauthorized = await requireAdminApiAuth(request);
  if (unauthorized) return unauthorized;

  const { id } = await context.params;
  let body: {
    status?: unknown;
    deliveryPayload?: unknown;
    adminNote?: unknown;
  };
  try {
    body = (await request.json()) as {
      status?: unknown;
      deliveryPayload?: unknown;
      adminNote?: unknown;
    };
  } catch {
    return NextResponse.json({ error: 'Payload JSON tidak valid.' }, { status: 400 });
  }

  const nextStatus =
    typeof body.status === 'string' && ALLOWED_STATUSES.has(body.status as StoreOrderStatus)
      ? (body.status as StoreOrderStatus)
      : null;

  if (!nextStatus) {
    return NextResponse.json({ error: 'Status pesanan tidak valid.' }, { status: 400 });
  }

  try {
    const supabase = getSupabaseAdmin();
    const { data: existing, error: findErr } = await supabase
      .from('store_orders')
      .select('*')
      .eq('id', id)
      .maybeSingle();

    if (findErr || !existing) {
      return NextResponse.json({ error: 'Pesanan tidak ditemukan.' }, { status: 404 });
    }

    const prevOrder = existing as StoreOrderRow;
    if (prevOrder.status === 'rejected') {
      return NextResponse.json(
        { error: 'Pesanan yang sudah ditolak tidak dapat diproses atau dikirim.' },
        { status: 409 }
      );
    }
    if (prevOrder.status === 'delivered' && nextStatus === 'rejected') {
      return NextResponse.json(
        { error: 'Pesanan yang sudah dikirim tidak dapat ditolak.' },
        { status: 409 }
      );
    }

    const deliveryPayload =
      typeof body.deliveryPayload === 'string' && body.deliveryPayload.trim()
        ? body.deliveryPayload.trim()
        : prevOrder.delivery_payload;

    if ((nextStatus === 'delivered' || nextStatus === 'warranty_resolved') && !deliveryPayload) {
      return NextResponse.json(
        { error: 'Isi data pengiriman / detail akun sebelum menandai pesanan Dikirim.' },
        { status: 400 }
      );
    }

    const adminNote =
      typeof body.adminNote === 'string' && body.adminNote.trim()
        ? body.adminNote.trim()
        : prevOrder.admin_note;

    const { data: updated, error: updateErr } = await supabase
      .from('store_orders')
      .update({
        status: nextStatus,
        delivery_payload: deliveryPayload,
        admin_note: adminNote,
        updated_at: new Date().toISOString(),
      })
      .eq('id', id)
      .select('*')
      .single();

    if (updateErr || !updated) {
      return NextResponse.json({ error: 'Gagal memperbarui status pesanan.' }, { status: 500 });
    }

    // Best-effort update stock & sold count in store_products if first delivery transition
    if (prevOrder.status !== 'delivered' && nextStatus === 'delivered') {
      try {
        const { data: prod } = await supabase
          .from('store_products')
          .select('id, stock, sold_count')
          .eq('slug', prevOrder.product_slug)
          .maybeSingle();
        if (prod) {
          const p = prod as { id: string; stock: number; sold_count: number };
          await supabase
            .from('store_products')
            .update({
              stock: Math.max(0, Number(p.stock) - prevOrder.quantity),
              sold_count: Number(p.sold_count) + prevOrder.quantity,
              updated_at: new Date().toISOString(),
            })
            .eq('id', p.id);
        }
      } catch {
        // Non-blocking inventory sync
      }
    }

    return NextResponse.json({ order: updated as StoreOrderRow });
  } catch {
    return NextResponse.json({ error: 'Terjadi kesalahan server.' }, { status: 500 });
  }
}
