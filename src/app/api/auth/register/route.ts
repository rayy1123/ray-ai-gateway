import { NextResponse } from 'next/server';
import { getAdminConfig } from '@/lib/env';
import { hashPassword } from '@/lib/crypto';
import { createSessionCookieHeader } from '@/lib/admin-auth';
import { getSupabaseAdmin } from '@/lib/supabase';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function mapDatabaseError(error: { code?: string; message?: string } | null): {
  status: number;
  message: string;
} {
  const code = error?.code ?? '';
  if (code === '23505') {
    return { status: 409, message: 'Email sudah terdaftar.' };
  }
  if (code === '42P01' || code === 'PGRST205') {
    return {
      status: 500,
      message: 'Tabel customers belum tersedia di Supabase. Jalankan supabase/schema.sql di SQL Editor.',
    };
  }
  if (code === '42501') {
    return {
      status: 500,
      message: 'Izin database Supabase belum diberikan ke service_role. Jalankan ulang supabase/schema.sql.',
    };
  }
  return { status: 500, message: 'Gagal membuat akun. Periksa konfigurasi database Supabase.' };
}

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
    const { data: existing, error: selectError } = await supabase
      .from('customers')
      .select('id')
      .eq('email', email)
      .maybeSingle();

    if (selectError) {
      console.error('Register lookup error:', selectError);
      const mapped = mapDatabaseError(selectError);
      return NextResponse.json({ error: mapped.message }, { status: mapped.status });
    }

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
      console.error('Register insert error:', error);
      const mapped = mapDatabaseError(error);
      return NextResponse.json({ error: mapped.message }, { status: mapped.status });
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
  } catch (err) {
    console.error('Register unexpected error:', err);
    return NextResponse.json({ error: 'Terjadi kesalahan server saat mendaftar.' }, { status: 500 });
  }
}
