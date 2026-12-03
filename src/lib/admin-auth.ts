import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { getSessionSecret } from '@/lib/env';
import {
  signAuthSession,
  verifyAuthSession,
  type AuthSessionClaims,
  type AuthSessionInput,
} from '@/lib/crypto';

export const ADMIN_SESSION_COOKIE = 'ray_admin_session';
const DEFAULT_TTL_SECONDS = 60 * 60 * 24 * 7;

export async function verifySessionCookieValue(
  cookieValue: string | undefined
): Promise<AuthSessionClaims | null> {
  if (!cookieValue) {
    return null;
  }
  try {
    return await verifyAuthSession(cookieValue, getSessionSecret());
  } catch {
    return null;
  }
}

export async function verifyAdminCookieValue(cookieValue: string | undefined): Promise<boolean> {
  const claims = await verifySessionCookieValue(cookieValue);
  return claims?.role === 'admin';
}

export async function createSessionCookieHeader(
  input: AuthSessionInput,
  maxAgeSeconds = DEFAULT_TTL_SECONDS
): Promise<string> {
  const token = await signAuthSession(input, getSessionSecret(), maxAgeSeconds);
  const securePart = process.env.NODE_ENV === 'production' ? '; Secure' : '';
  return `${ADMIN_SESSION_COOKIE}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAgeSeconds}${securePart}`;
}

export async function createAdminCookieHeader(maxAgeSeconds = DEFAULT_TTL_SECONDS): Promise<string> {
  return createSessionCookieHeader({ role: 'admin' }, maxAgeSeconds);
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

export async function requireCustomerApiAuth(
  request: Request
): Promise<
  | { ok: true; session: Extract<AuthSessionClaims, { role: 'customer' }> }
  | { ok: false; response: NextResponse }
> {
  const cookieValue = extractCookieFromHeader(request.headers.get('cookie'), ADMIN_SESSION_COOKIE);
  const claims = await verifySessionCookieValue(cookieValue);
  if (!claims || claims.role !== 'customer') {
    return {
      ok: false,
      response: NextResponse.json(
        { error: 'Unauthorized. Silakan login terlebih dahulu.' },
        { status: 401 }
      ),
    };
  }
  return { ok: true, session: claims };
}

export async function getServerAuthSession(): Promise<AuthSessionClaims | null> {
  const cookieStore = await cookies();
  const value = cookieStore.get(ADMIN_SESSION_COOKIE)?.value;
  return verifySessionCookieValue(value);
}

export async function isAdminAuthenticated(): Promise<boolean> {
  const session = await getServerAuthSession();
  return session?.role === 'admin';
}
