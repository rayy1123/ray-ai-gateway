import { NextResponse } from 'next/server';
import { getAdminConfig } from '@/lib/env';
import { constantTimeEqual, hashApiKey } from '@/lib/crypto';
import { createSessionCookieHeader } from '@/lib/admin-auth';
import { getSupabaseAdmin } from '@/lib/supabase';

export async function POST(request: Request): Promise<Response> {
  let body: { email?: unknown; code?: unknown; name?: unknown };
  try {
    body = (await request.json()) as { email?: unknown; code?: unknown; name?: unknown };
  } catch {
    return NextResponse.json({ error: 'Payload JSON tidak valid.' }, { status: 400 });
  }

  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
  const code = typeof body.code === 'string' ? body.code.trim() : '';
  const providedName = typeof body.name === 'string' ? body.name.trim() : '';

  if (!email || !/^\d{6}$/.test(code)) {
    return NextResponse.json({ error: 'Masukkan email dan 6 digit kode OTP.' }, { status: 400 });
  }

  try {
    const adminCfg = getAdminConfig();
    if (email === adminCfg.email) {
      return NextResponse.json({ error: 'Kode OTP tidak valid.' }, { status: 403 });
    }
  } catch {
    // Ignore if admin config missing
  }

  try {
    const supabase = getSupabaseAdmin();
    const { data: otpRow, error: otpErr } = await supabase
      .from('email_otps')
      .select('id, email, code_hash, expires_at')
      .eq('email', email)
      .is('used_at', null)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle();

    if (otpErr || !otpRow) {
      return NextResponse.json({ error: 'Kode OTP tidak ditemukan atau sudah kedaluwarsa.' }, { status: 401 });
    }

    if (new Date(otpRow.expires_at as string).getTime() <= Date.now()) {
      return NextResponse.json({ error: 'Kode OTP sudah kedaluwarsa. Minta kode baru.' }, { status: 401 });
    }

    const expectedHash = await hashApiKey(`otp:${email}:${code}`);
    if (!constantTimeEqual(expectedHash, String(otpRow.code_hash))) {
      return NextResponse.json({ error: 'Kode OTP salah.' }, { status: 401 });
    }

    await supabase
      .from('email_otps')
      .update({ used_at: new Date().toISOString() })
      .eq('id', otpRow.id as string);

    const { data: existingCustomer, error: custErr } = await supabase
      .from('customers')
      .select('id, name, email')
      .eq('email', email)
      .maybeSingle();

    if (custErr) {
      return NextResponse.json({ error: 'Gagal memuat data akun.' }, { status: 500 });
    }

    let customerId: string;
    let customerName: string;

    if (existingCustomer) {
      customerId = existingCustomer.id as string;
      customerName = existingCustomer.name as string;
      await supabase
        .from('customers')
        .update({ email_verified: true, updated_at: new Date().toISOString() })
        .eq('id', customerId);
    } else {
      const displayName = providedName || email.split('@')[0];
      const { data: created, error: insertErr } = await supabase
        .from('customers')
        .insert({
          name: displayName,
          email,
          password_hash: null,
          auth_provider: 'smtp',
          email_verified: true,
        })
        .select('id, name, email')
        .single();

      if (insertErr || !created) {
        return NextResponse.json({ error: 'Gagal membuat akun customer.' }, { status: 500 });
      }
      customerId = created.id as string;
      customerName = created.name as string;
    }

    const cookieHeader = await createSessionCookieHeader({
      role: 'customer',
      customerId,
      email,
      name: customerName,
    });

    return NextResponse.json(
      { ok: true, redirectTo: '/dashboard' },
      { status: 200, headers: { 'Set-Cookie': cookieHeader } }
    );
  } catch {
    return NextResponse.json({ error: 'Terjadi kesalahan server.' }, { status: 500 });
  }
}
