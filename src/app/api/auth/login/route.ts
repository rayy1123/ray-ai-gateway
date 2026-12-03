import { NextResponse } from 'next/server';
import { getAdminConfig } from '@/lib/env';
import { constantTimeEqual, verifyPassword } from '@/lib/crypto';
import { createSessionCookieHeader } from '@/lib/admin-auth';
import { getSupabaseAdmin, type CustomerRow } from '@/lib/supabase';

export async function POST(request: Request): Promise<Response> {
  let body: { email?: unknown; password?: unknown };
  try {
    body = (await request.json()) as { email?: unknown; password?: unknown };
  } catch {
    return NextResponse.json({ error: 'Payload JSON tidak valid.' }, { status: 400 });
  }

  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
  const password = typeof body.password === 'string' ? body.password : '';

  if (!email || !password) {
    return NextResponse.json({ error: 'Email dan password wajib diisi.' }, { status: 400 });
  }

  try {
    const adminCfg = getAdminConfig();
    if (
      constantTimeEqual(email, adminCfg.email) &&
      constantTimeEqual(password, adminCfg.password)
    ) {
      const cookieHeader = await createSessionCookieHeader({ role: 'admin' });
      return NextResponse.json(
        { ok: true, redirectTo: '/admin' },
        { status: 200, headers: { 'Set-Cookie': cookieHeader } }
      );
    }
  } catch {
    // Fall through to customer check or generic auth failure
  }

  try {
    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from('customers')
      .select('id, name, email, password_hash')
      .eq('email', email)
      .maybeSingle();

    if (error || !data) {
      return NextResponse.json({ error: 'Email atau password salah.' }, { status: 401 });
    }

    const customer = data as Omit<Pick<CustomerRow, 'id' | 'name' | 'email'>, never> & {
      password_hash: string | null;
    };

    if (!customer.password_hash) {
      return NextResponse.json(
        { error: 'Akun ini terdaftar lewat Google atau Kode Email. Silakan masuk dengan metode tersebut.' },
        { status: 401 }
      );
    }

    const ok = await verifyPassword(password, customer.password_hash);
    if (!ok) {
      return NextResponse.json({ error: 'Email atau password salah.' }, { status: 401 });
    }

    const cookieHeader = await createSessionCookieHeader({
      role: 'customer',
      customerId: customer.id,
      email: customer.email,
      name: customer.name,
    });

    return NextResponse.json(
      { ok: true, redirectTo: '/dashboard' },
      { status: 200, headers: { 'Set-Cookie': cookieHeader } }
    );
  } catch {
    return NextResponse.json({ error: 'Terjadi kesalahan server.' }, { status: 500 });
  }
}
