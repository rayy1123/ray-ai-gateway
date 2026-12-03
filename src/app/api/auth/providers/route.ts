import { NextResponse } from 'next/server';
import { getGoogleOAuthConfig, getSmtpConfig } from '@/lib/env';

export async function GET(): Promise<Response> {
  return NextResponse.json({
    googleEnabled: Boolean(getGoogleOAuthConfig()),
    smtpEnabled: Boolean(getSmtpConfig()),
  });
}
