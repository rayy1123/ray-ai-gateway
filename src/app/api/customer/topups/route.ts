import { NextResponse } from 'next/server';
import { requireCustomerApiAuth } from '@/lib/admin-auth';
import { getSupabaseAdmin } from '@/lib/supabase';

export async function POST(request: Request): Promise<Response> {
  const auth = await requireCustomerApiAuth(request);
  if (!auth.ok) return auth.response;

  let body: {
    packageName?: unknown;
    amountIdr?: unknown;
    senderName?: unknown;
    notes?: unknown;
  };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: 'Payload JSON tidak valid.' }, { status: 400 });
  }

  const packageName =
    typeof body.packageName === 'string' && body.packageName.trim()
      ? body.packageName.trim()
      : 'Top Up Kuota QRIS';
  const amountIdr = Number(body.amountIdr);
  if (!Number.isFinite(amountIdr) || !Number.isInteger(amountIdr) || amountIdr < 5000) {
    return NextResponse.json(
      { error: 'Nominal top up minimal Rp 5.000 (bilangan bulat).' },
      { status: 400 }
    );
  }

  const senderName =
    typeof body.senderName === 'string' && body.senderName.trim() ? body.senderName.trim() : null;
  const notes = typeof body.notes === 'string' && body.notes.trim() ? body.notes.trim() : null;

  try {
    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from('topup_orders')
      .insert({
        customer_id: auth.session.customerId,
        package_name: packageName,
        amount_idr: amountIdr,
        sender_name: senderName,
        notes,
        status: 'pending',
      })
      .select('id, package_name, amount_idr, sender_name, notes, status, admin_note, created_at')
      .single();

    if (error || !data) {
      return NextResponse.json({ error: 'Gagal mengirim konfirmasi QRIS.' }, { status: 500 });
    }
    return NextResponse.json({ order: data }, { status: 201 });
  } catch {
    return NextResponse.json({ error: 'Terjadi kesalahan server.' }, { status: 500 });
  }
}
