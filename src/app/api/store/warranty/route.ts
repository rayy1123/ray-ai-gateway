import { NextResponse } from 'next/server';
import { getSupabaseAdmin, type StoreOrderRow } from '@/lib/supabase';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function POST(request: Request): Promise<Response> {
  let body: { invoiceCode?: unknown; email?: unknown; claimNote?: unknown };
  try {
    body = (await request.json()) as { invoiceCode?: unknown; email?: unknown; claimNote?: unknown };
  } catch {
    return NextResponse.json({ error: 'Payload JSON tidak valid.' }, { status: 400 });
  }

  const invoiceCode =
    typeof body.invoiceCode === 'string' ? body.invoiceCode.trim().toUpperCase() : '';
  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
  const claimNote = typeof body.claimNote === 'string' ? body.claimNote.trim() : '';

  if (!invoiceCode || !EMAIL_REGEX.test(email)) {
    return NextResponse.json(
      { error: 'Kode invoice dan email pembeli yang valid wajib diisi.' },
      { status: 400 }
    );
  }
  if (claimNote.length < 10) {
    return NextResponse.json(
      { error: 'Jelaskan kendala garansi minimal 10 karakter agar tim bisa cepat memproses.' },
      { status: 400 }
    );
  }

  try {
    const supabase = getSupabaseAdmin();
    const { data: existing, error: findErr } = await supabase
      .from('store_orders')
      .select('*')
      .eq('invoice_code', invoiceCode)
      .eq('buyer_email', email)
      .maybeSingle();

    if (findErr) {
      return NextResponse.json({ error: 'Gagal memeriksa data invoice.' }, { status: 500 });
    }
    if (!existing) {
      return NextResponse.json(
        { error: 'Invoice tidak ditemukan atau email pembeli tidak sesuai.' },
        { status: 404 }
      );
    }

    const order = existing as StoreOrderRow;
    if (order.status !== 'delivered' && order.status !== 'warranty_resolved') {
      return NextResponse.json(
        { error: 'Klaim garansi hanya dapat diajukan untuk pesanan yang sudah berstatus dikirim.' },
        { status: 400 }
      );
    }

    const { data: updated, error: updateErr } = await supabase
      .from('store_orders')
      .update({
        status: 'warranty_requested',
        warranty_claim_note: claimNote,
        warranty_requested_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      })
      .eq('id', order.id)
      .select('*')
      .single();

    if (updateErr || !updated) {
      return NextResponse.json({ error: 'Gagal mengirim pengajuan klaim garansi.' }, { status: 500 });
    }

    return NextResponse.json({ order: updated as StoreOrderRow });
  } catch {
    return NextResponse.json({ error: 'Terjadi kesalahan server.' }, { status: 500 });
  }
}
