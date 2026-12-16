import { NextResponse } from 'next/server';
import { requireAdminApiAuth } from '@/lib/admin-auth';
import { getSupabaseAdmin, type StoreProductRow } from '@/lib/supabase';

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function PATCH(request: Request, context: RouteContext): Promise<Response> {
  const unauthorized = await requireAdminApiAuth(request);
  if (unauthorized) return unauthorized;

  const { id } = await context.params;
  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: 'Payload JSON tidak valid.' }, { status: 400 });
  }

  const updates: Record<string, unknown> = {
    updated_at: new Date().toISOString(),
  };

  if (typeof body.title === 'string' && body.title.trim()) updates.title = body.title.trim();
  if (typeof body.category === 'string' && body.category.trim()) updates.category = body.category.trim();
  if (body.badge !== undefined) {
    updates.badge = typeof body.badge === 'string' && body.badge.trim() ? body.badge.trim() : null;
  }
  if (body.deliveryType === 'instant' || body.deliveryType === 'manual') {
    updates.delivery_type = body.deliveryType;
  }
  if (typeof body.deliveryEstimate === 'string' && body.deliveryEstimate.trim()) {
    updates.delivery_estimate = body.deliveryEstimate.trim();
  }
  if (typeof body.basePriceIdr === 'number' && body.basePriceIdr >= 0) {
    updates.base_price_idr = Math.round(body.basePriceIdr);
  }
  if (typeof body.sellPriceIdr === 'number' && body.sellPriceIdr > 0) {
    updates.sell_price_idr = Math.round(body.sellPriceIdr);
  }
  if (body.compareAtIdr !== undefined) {
    const val = Number(body.compareAtIdr);
    updates.compare_at_idr = Number.isFinite(val) && val > 0 ? Math.round(val) : null;
  }
  if (typeof body.stock === 'number' && body.stock >= 0) {
    updates.stock = Math.round(body.stock);
  }
  if (typeof body.isFlashSale === 'boolean') updates.is_flash_sale = body.isFlashSale;
  if (typeof body.isActive === 'boolean') updates.is_active = body.isActive;
  if (typeof body.warrantyDays === 'number' && body.warrantyDays >= 0) {
    updates.warranty_days = Math.round(body.warrantyDays);
  }
  if (typeof body.description === 'string') updates.description = body.description.trim();

  try {
    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from('store_products')
      .update(updates)
      .eq('id', id)
      .select('*')
      .single();

    if (error || !data) {
      return NextResponse.json({ error: 'Produk tidak ditemukan di database.' }, { status: 404 });
    }

    return NextResponse.json({ product: data as StoreProductRow });
  } catch {
    return NextResponse.json({ error: 'Gagal memperbarui produk.' }, { status: 500 });
  }
}

export async function DELETE(request: Request, context: RouteContext): Promise<Response> {
  const unauthorized = await requireAdminApiAuth(request);
  if (unauthorized) return unauthorized;

  const { id } = await context.params;
  try {
    const supabase = getSupabaseAdmin();
    const { error } = await supabase.from('store_products').delete().eq('id', id);
    if (error) {
      return NextResponse.json({ error: 'Gagal menghapus produk.' }, { status: 500 });
    }
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: 'Terjadi kesalahan server.' }, { status: 500 });
  }
}
