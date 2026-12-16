import { NextResponse } from 'next/server';
import { requireAdminApiAuth } from '@/lib/admin-auth';
import { getSupabaseAdmin, type StoreProductRow } from '@/lib/supabase';
import { DEFAULT_STORE_PRODUCTS, STORE_CATEGORIES, applyStoreMarkup100 } from '@/lib/store-catalog';
import { listStoreProducts } from '@/lib/store-service';

function slugify(input: string): string {
  return input
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);
}

export async function GET(request: Request): Promise<Response> {
  const unauthorized = await requireAdminApiAuth(request);
  if (unauthorized) return unauthorized;

  const { products, fromDatabase } = await listStoreProducts({ includeInactive: true });
  return NextResponse.json({ products, fromDatabase });
}

export async function POST(request: Request): Promise<Response> {
  const unauthorized = await requireAdminApiAuth(request);
  if (unauthorized) return unauthorized;

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: 'Payload JSON tidak valid.' }, { status: 400 });
  }

  try {
    const supabase = getSupabaseAdmin();

    if (body.action === 'seed_defaults') {
      const rows = DEFAULT_STORE_PRODUCTS.map((p) => ({
        slug: p.slug,
        title: p.title,
        category: p.category,
        badge: p.badge,
        delivery_type: p.deliveryType,
        delivery_estimate: p.deliveryEstimate,
        base_price_idr: p.basePriceIdr,
        sell_price_idr: p.sellPriceIdr,
        compare_at_idr: p.compareAtIdr,
        stock: p.stock,
        sold_count: p.soldCount,
        rating: p.rating,
        review_count: p.reviewCount,
        is_flash_sale: p.isFlashSale,
        is_active: p.isActive,
        requires_customer_input: p.requiresCustomerInput,
        warranty_days: p.warrantyDays,
        description: p.description,
        theme: p.theme,
        icon_label: p.iconLabel,
      }));

      const { data, error } = await supabase
        .from('store_products')
        .upsert(rows, { onConflict: 'slug' })
        .select('*');

      if (error) {
        return NextResponse.json(
          { error: 'Gagal mengimpor katalog produk. Pastikan schema.sql sudah dijalankan.' },
          { status: 500 }
        );
      }

      return NextResponse.json({
        ok: true,
        importedCount: Array.isArray(data) ? data.length : rows.length,
      });
    }

    const title = typeof body.title === 'string' ? body.title.trim() : '';
    const category =
      typeof body.category === 'string' && STORE_CATEGORIES.includes(body.category as never)
        ? body.category
        : 'AI Chat & Akun';
    const basePriceIdr = Math.max(0, Math.round(Number(body.basePriceIdr ?? 0)));
    const sellPriceRaw = Number(body.sellPriceIdr ?? 0);
    const sellPriceIdr =
      Number.isFinite(sellPriceRaw) && sellPriceRaw > 0
        ? Math.round(sellPriceRaw)
        : applyStoreMarkup100(basePriceIdr);

    if (title.length < 2) {
      return NextResponse.json({ error: 'Nama produk minimal 2 karakter.' }, { status: 400 });
    }
    if (!Number.isFinite(sellPriceIdr) || sellPriceIdr <= 0) {
      return NextResponse.json({ error: 'Harga jual harus lebih dari Rp 0.' }, { status: 400 });
    }

    const rawSlug = typeof body.slug === 'string' && body.slug.trim() ? body.slug.trim() : title;
    const slug = `${slugify(rawSlug) || 'produk'}-${Date.now().toString(36).slice(-4)}`;

    const compareAtNum = Number(body.compareAtIdr ?? 0);
    const compareAtIdr =
      Number.isFinite(compareAtNum) && compareAtNum > sellPriceIdr
        ? Math.round(compareAtNum)
        : null;

    const { data, error } = await supabase
      .from('store_products')
      .insert({
        slug,
        title,
        category,
        badge: typeof body.badge === 'string' && body.badge.trim() ? body.badge.trim() : null,
        delivery_type: body.deliveryType === 'manual' ? 'manual' : 'instant',
        delivery_estimate:
          typeof body.deliveryEstimate === 'string' && body.deliveryEstimate.trim()
            ? body.deliveryEstimate.trim()
            : 'Instan ± 1 mnt kirim',
        base_price_idr: basePriceIdr,
        sell_price_idr: sellPriceIdr,
        compare_at_idr: compareAtIdr,
        stock: Math.max(0, Math.round(Number(body.stock ?? 20))),
        is_flash_sale: Boolean(body.isFlashSale),
        is_active: body.isActive !== false,
        requires_customer_input:
          typeof body.requiresCustomerInput === 'string' && body.requiresCustomerInput.trim()
            ? body.requiresCustomerInput.trim()
            : null,
        warranty_days: Math.max(0, Math.round(Number(body.warrantyDays ?? 30))),
        description:
          typeof body.description === 'string' && body.description.trim()
            ? body.description.trim()
            : title,
        theme: typeof body.theme === 'string' && body.theme.trim() ? body.theme.trim() : 'blue',
        icon_label:
          typeof body.iconLabel === 'string' && body.iconLabel.trim()
            ? body.iconLabel.trim()
            : title.slice(0, 18),
      })
      .select('*')
      .single();

    if (error || !data) {
      return NextResponse.json({ error: 'Gagal menambahkan produk ke database.' }, { status: 500 });
    }

    return NextResponse.json({ product: data as StoreProductRow }, { status: 201 });
  } catch {
    return NextResponse.json({ error: 'Terjadi kesalahan server.' }, { status: 500 });
  }
}
