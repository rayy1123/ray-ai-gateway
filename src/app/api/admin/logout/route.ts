import { NextResponse } from 'next/server';
import { clearAdminCookieHeader } from '@/lib/admin-auth';

export async function POST(): Promise<Response> {
  return NextResponse.json(
    { ok: true },
    {
      status: 200,
      headers: {
        'Set-Cookie': clearAdminCookieHeader(),
      },
    }
  );
}
