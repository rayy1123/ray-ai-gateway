import { NextResponse } from 'next/server';
import { getAdminConfig } from '@/lib/env';
import { constantTimeEqual } from '@/lib/crypto';
import { createAdminCookieHeader } from '@/lib/admin-auth';

export async function POST(request: Request): Promise<Response> {
  let body: { password?: unknown };
  try {
    body = (await request.json()) as { password?: unknown };
  } catch {
    return NextResponse.json({ error: 'Payload JSON tidak valid.' }, { status: 400 });
  }

  const password = typeof body.password === 'string' ? body.password : '';
  if (!password) {
    return NextResponse.json({ error: 'Password admin wajib diisi.' }, { status: 400 });
  }

  let expectedPassword: string;
  try {
    expectedPassword = getAdminConfig().password;
  } catch {
    return NextResponse.json(
      { error: 'Konfigurasi admin di server belum lengkap.' },
      { status: 500 }
    );
  }

  if (!constantTimeEqual(password, expectedPassword)) {
    return NextResponse.json({ error: 'Password admin salah.' }, { status: 401 });
  }

  const cookieHeader = await createAdminCookieHeader();
  return NextResponse.json(
    { ok: true },
    {
      status: 200,
      headers: {
        'Set-Cookie': cookieHeader,
      },
    }
  );
}
