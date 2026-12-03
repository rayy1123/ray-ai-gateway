import { NextResponse } from 'next/server';
import { getAdminConfig } from '@/lib/env';
import { hashPassword } from '@/lib/crypto';
import { createSessionCookieHeader } from '@/lib/admin-auth';
import { getSupabaseAdmin } from '@/lib/supabase';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function POST(request: Request): Promise<Response> {
  let body: { name?: unknown; email?: unknown; password?: unknown };
  try {
    body = (await request.json()) as { name?: unknown; email?: unknown; password?: unknown };
  } catch {
    return NextResponse.json({ error: 'Payload JSON tidak valid.' }, { status: 400 });
  }

  const name = typeof body.name === 'string' ? body.name.trim() : '';
  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
  const password = typeof body.password === 'string' ? body.password : '';

  if (!name || name.length < 2) {
    return NextResponse.json({ error: 'Nama lengkap minimal 2 karakter.' }, { status: 400 });
  }
  if (!EMAIL_REGEX.test(email)) {
    return NextResponse.json({ error: 'Format email tidak valid.' }, { status: 400 });
  }
  if (password.length < 6) {
    return NextResponse.json({ error: 'Password minimal 6 karakter.' }, { status: 400 });
  }

  try {
    const adminCfg = getAdminConfig();
    if (email === adminCfg.email) {
      return NextResponse.json({ error: 'Email sudah terdaftar.' }, { status: 409 });
    }
  } catch {
    // Ignore if admin env not set in isolated test
  }

  try {
    const supabase = getSupabaseAdmin();
    const { data: existing } = await supabase
      .from('customers')
      .select('id')
      .eq('email', email)
      .maybeSingle();

    if (existing) {
      return NextResponse.json({ error: 'Email sudah terdaftar.' }, { status: 409 });
    }

    const passwordHash = await hashPassword(password);
    const { data, error } = await supabase
      .from('customers')
      .insert({
        name,
        email,
        password_hash: passwordHash,
      })
      .select('id, name, email')
      .single();

    if (error || !data) {
      return NextResponse.json({ error: 'Gagal membuat akun.' }, { status: 500 });
    }

    const cookieHeader = await createSessionCookieHeader({
      role: 'customer',
      customerId: data.id as string,
      email: data.email as string,
      name: data.name as string,
    });

    return NextResponse.json(
      { ok: true, redirectTo: '/dashboard' },
      { status: 201, headers: { 'Set-Cookie': cookieHeader } }
    );
  } catch {
    return NextResponse.json({ error: 'Terjadi kesalahan server.' }, { status: 500 });
  }
}
