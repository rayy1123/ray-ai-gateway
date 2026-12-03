import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { getAdminConfig } from '@/lib/env';
import { signAdminSession, verifyAdminSession } from '@/lib/crypto';

export const ADMIN_SESSION_COOKIE = 'ray_admin_session';
const DEFAULT_TTL_SECONDS = 60 * 60 * 24 * 7;

export async function verifyAdminCookieValue(cookieValue: string | undefined): Promise<boolean> {
  if (!cookieValue) {
    return false;
  }
  try {
    const { sessionSecret } = getAdminConfig();
    return await verifyAdminSession(cookieValue, sessionSecret);
  } catch {
    return false;
  }
}

export async function createAdminCookieHeader(maxAgeSeconds = DEFAULT_TTL_SECONDS): Promise<string> {
  const { sessionSecret } = getAdminConfig();
  const token = await signAdminSession(sessionSecret, maxAgeSeconds);
  const securePart = process.env.NODE_ENV === 'production' ? '; Secure' : '';
  return `${ADMIN_SESSION_COOKIE}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAgeSeconds}${securePart}`;
}

export function clearAdminCookieHeader(): string {
  const securePart = process.env.NODE_ENV === 'production' ? '; Secure' : '';
  return `${ADMIN_SESSION_COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${securePart}`;
}

export function extractCookieFromHeader(cookieHeader: string | null, name: string): string | undefined {
  if (!cookieHeader) {
    return undefined;
  }
  const parts = cookieHeader.split(';');
  for (const part of parts) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    if (key === name) {
      return part.slice(idx + 1).trim();
    }
  }
  return undefined;
}

export async function requireAdminApiAuth(request: Request): Promise<NextResponse | null> {
  const cookieValue = extractCookieFromHeader(request.headers.get('cookie'), ADMIN_SESSION_COOKIE);
  const valid = await verifyAdminCookieValue(cookieValue);
  if (!valid) {
    return NextResponse.json({ error: 'Unauthorized. Silakan login terlebih dahulu.' }, { status: 401 });
  }
  return null;
}

export async function isAdminAuthenticated(): Promise<boolean> {
  const cookieStore = await cookies();
  const value = cookieStore.get(ADMIN_SESSION_COOKIE)?.value;
  return verifyAdminCookieValue(value);
}
