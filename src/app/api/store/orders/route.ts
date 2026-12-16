import { NextResponse } from 'next/server';
import {
  ADMIN_SESSION_COOKIE,
  extractCookieFromHeader,
  verifySessionCookieValue,
} from '@/lib/admin-auth';
import { getSupabaseAdmin, type StoreOrderRow } from '@/lib/supabase';
import { findStoreProductBySlug, generateInvoiceCode } from '@/lib/store-service';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

async function getAuthClaims(request: Request) {
  const cookieValue = extractCookieFromHeader(request.headers.get('cookie'), ADMIN_SESSION_COOKIE);
  return verifySessionCookieValue(cookieValue);
}

export async function GET(request: Request): Promise<Response> {
  const url = new URL(request.url);
  const code = url.searchParams.get('code')?.trim().toUpperCase() ?? '';
  const email = url.searchParams.get('email')?.trim().toLowerCase() ?? '';

  try {
    const supabase = getSupabaseAdmin();

    if (code) {
      if (!EMAIL_REGEX.test(email)) {
        return NextResponse.json(
          { error: 'Masukkan kode invoice dan email pembeli yang sesuai.' },
          { status: 400 }
        );
      }

      const { data, error } = await supabase
        .from('store_orders')
        .select('*')
        .eq('invoice_code', code)
        .eq('buyer_email', email)
        .maybeSingle();

      if (error) {
        return NextResponse.json({ error: 'Gagal memeriksa data invoice.' }, { status: 500 });
      }
      if (!data) {
        return NextResponse.json(
          { error: 'Invoice tidak ditemukan atau email pembeli tidak cocok.' },
          { status: 404 }
        );
      }

      return NextResponse.json({ order: data as StoreOrderRow });
    }

    const session = await getAuthClaims(request);
    if (!session || session.role !== 'customer') {
      return NextResponse.json({ error: 'Silakan login atau masukkan kode invoice & email.' }, { status: 401 });
    }

    const { data, error } = await supabase
      .from('store_orders')
      .select('*')
      .or(`customer_id.eq.${session.customerId},buyer_email.eq.${session.email}`)
      .order('created_at', { ascending: false })
      .limit(50);

    if (error) {
      return NextResponse.json({ error: 'Gagal memuat riwayat pesanan.' }, { status: 500 });
    }

    return NextResponse.json({ orders: (data ?? []) as StoreOrderRow[] });
  } catch {
    return NextResponse.json({ error: 'Terjadi kesalahan server.' }, { status: 500 });
  }
}

export async function POST(request: Request): Promise<Response> {
  const session = await getAuthClaims(request);
  if (!session) {
    return NextResponse.json(
      { error: 'Silakan login terlebih dahulu sebelum melakukan pembelian dan konfirmasi pembayaran QRIS.' },
      { status: 401 }
    );
  }

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: 'Payload JSON tidak valid.' }, { status: 400 });
  }

  const productSlug = typeof body.productSlug === 'string' ? body.productSlug.trim() : '';
  const buyerName = typeof body.buyerName === 'string' ? body.buyerName.trim() : '';
  const buyerEmail = typeof body.buyerEmail === 'string' ? body.buyerEmail.trim().toLowerCase() : '';
  const buyerContact = typeof body.buyerContact === 'string' ? body.buyerContact.trim() : '';
  const buyerInput = typeof body.buyerInput === 'string' && body.buyerInput.trim() ? body.buyerInput.trim() : null;
  const paymentSender = typeof body.paymentSender === 'string' ? body.paymentSender.trim() : '';
  const paymentNote = typeof body.paymentNote === 'string' && body.paymentNote.trim() ? body.paymentNote.trim() : null;
  const qtyRaw = typeof body.quantity === 'number' ? body.quantity : Number(body.quantity ?? 1);
  const quantity = Number.isInteger(qtyRaw) ? qtyRaw : Math.floor(qtyRaw);

  if (!productSlug) {
    return NextResponse.json({ error: 'Produk wajib dipilih.' }, { status: 400 });
  }
  if (!Number.isInteger(quantity) || quantity < 1 || quantity > 20) {
    return NextResponse.json({ error: 'Jumlah pembelian harus antara 1 hingga 20.' }, { status: 400 });
  }
  if (buyerName.length < 2) {
    return NextResponse.json({ error: 'Nama pembeli minimal 2 karakter.' }, { status: 400 });
  }
  if (!EMAIL_REGEX.test(buyerEmail)) {
    return NextResponse.json({ error: 'Format email pembeli tidak valid.' }, { status: 400 });
  }
  if (buyerContact.length < 6) {
    return NextResponse.json({ error: 'Nomor WhatsApp / kontak pengiriman wajib diisi.' }, { status: 400 });
  }
  if (paymentSender.length < 2) {
    return NextResponse.json({ error: 'Nama pengirim QRIS / e-wallet wajib diisi.' }, { status: 400 });
  }

  const product = await findStoreProductBySlug(productSlug);
  if (!product || !product.isActive) {
    return NextResponse.json({ error: 'Produk tidak ditemukan atau sedang nonaktif.' }, { status: 404 });
  }
  if (product.stock < quantity) {
    return NextResponse.json(
      { error: `Stok produk tersisa ${product.stock}. Kurangi jumlah pesanan.` },
      { status: 409 }
    );
  }

  const unitPriceIdr = product.sellPriceIdr;
  const totalPriceIdr = unitPriceIdr * quantity;
  const invoiceCode = generateInvoiceCode();
  const customerId = session.role === 'customer' ? session.customerId : null;
  const resolvedEmail = session.role === 'customer' ? session.email.toLowerCase() : buyerEmail;

  try {
    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from('store_orders')
      .insert({
        invoice_code: invoiceCode,
        customer_id: customerId,
        product_slug: product.slug,
        product_title: product.title,
        quantity,
        unit_price_idr: unitPriceIdr,
        total_price_idr: totalPriceIdr,
        buyer_name: buyerName,
        buyer_email: resolvedEmail,
        buyer_contact: buyerContact,
        buyer_input: buyerInput,
        payment_sender: paymentSender,
        payment_note: paymentNote,
        status: 'awaiting_verification',
      })
      .select('*')
      .single();

    if (error || !data) {
      const code = (error as { code?: string } | null)?.code ?? '';
      if (code === '42P01' || code === 'PGRST205') {
        return NextResponse.json(
          { error: 'Tabel store_orders belum tersedia di Supabase. Jalankan supabase/schema.sql di SQL Editor.' },
          { status: 500 }
        );
      }
      return NextResponse.json({ error: 'Gagal membuat pesanan QRIS.' }, { status: 500 });
    }

    return NextResponse.json({ order: data as StoreOrderRow }, { status: 201 });
  } catch {
    return NextResponse.json({ error: 'Terjadi kesalahan server saat checkout.' }, { status: 500 });
  }
}
