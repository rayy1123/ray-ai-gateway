import { getAdminConfig, getGoogleOAuthConfig } from '@/lib/env';
import { constantTimeEqual } from '@/lib/crypto';
import { createSessionCookieHeader, extractCookieFromHeader } from '@/lib/admin-auth';
import { getSupabaseAdmin } from '@/lib/supabase';
import { OAUTH_STATE_COOKIE } from '@/app/api/auth/google/route';

function resolveOrigin(request: Request): string {
  const url = new URL(request.url);
  const forwardedHost = request.headers.get('x-forwarded-host');
  const forwardedProto = request.headers.get('x-forwarded-proto');
  if (forwardedHost) {
    return `${forwardedProto ?? 'https'}://${forwardedHost}`;
  }
  return url.origin;
}

export async function GET(request: Request): Promise<Response> {
  const origin = resolveOrigin(request);
  const url = new URL(request.url);
  const code = url.searchParams.get('code');
  const state = url.searchParams.get('state');
  const expectedState = extractCookieFromHeader(request.headers.get('cookie'), OAUTH_STATE_COOKIE);

  const googleCfg = getGoogleOAuthConfig();
  if (!googleCfg) {
    return Response.redirect(`${origin}/login?error=google_not_configured`, 307);
  }

  if (!code || !state || !expectedState || !constantTimeEqual(state, expectedState)) {
    return Response.redirect(`${origin}/login?error=google_auth_failed`, 307);
  }

  try {
    const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        code,
        client_id: googleCfg.clientId,
        client_secret: googleCfg.clientSecret,
        redirect_uri: `${origin}/api/auth/google/callback`,
        grant_type: 'authorization_code',
      }),
    });

    if (!tokenRes.ok) {
      return Response.redirect(`${origin}/login?error=google_auth_failed`, 307);
    }

    const tokenJson = (await tokenRes.json()) as { access_token?: string };
    if (!tokenJson.access_token) {
      return Response.redirect(`${origin}/login?error=google_auth_failed`, 307);
    }

    const profileRes = await fetch('https://openidconnect.googleapis.com/v1/userinfo', {
      headers: { Authorization: `Bearer ${tokenJson.access_token}` },
    });
    if (!profileRes.ok) {
      return Response.redirect(`${origin}/login?error=google_auth_failed`, 307);
    }

    const profile = (await profileRes.json()) as {
      email?: string;
      name?: string;
      email_verified?: boolean;
    };

    const email = profile.email?.trim().toLowerCase();
    if (!email || profile.email_verified === false) {
      return Response.redirect(`${origin}/login?error=google_email_unverified`, 307);
    }

    const clearStateCookie = `${OAUTH_STATE_COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`;

    try {
      const adminCfg = getAdminConfig();
      if (constantTimeEqual(email, adminCfg.email)) {
        const sessionCookie = await createSessionCookieHeader({ role: 'admin' });
        const headers = new Headers({ Location: `${origin}/admin` });
        headers.append('Set-Cookie', sessionCookie);
        headers.append('Set-Cookie', clearStateCookie);
        return new Response(null, { status: 307, headers });
      }
    } catch {
      // Ignore if admin config missing
    }

    const supabase = getSupabaseAdmin();
    const { data: existing, error: selectErr } = await supabase
      .from('customers')
      .select('id, name, email')
      .eq('email', email)
      .maybeSingle();

    if (selectErr) {
      return Response.redirect(`${origin}/login?error=database_error`, 307);
    }

    let customerId: string;
    let customerName: string;

    if (existing) {
      customerId = existing.id as string;
      customerName = existing.name as string;
      await supabase
        .from('customers')
        .update({ email_verified: true, updated_at: new Date().toISOString() })
        .eq('id', customerId);
    } else {
      const displayName = profile.name?.trim() || email.split('@')[0];
      const { data: created, error: insertErr } = await supabase
        .from('customers')
        .insert({
          name: displayName,
          email,
          password_hash: null,
          auth_provider: 'google',
          email_verified: true,
        })
        .select('id, name, email')
        .single();

      if (insertErr || !created) {
        return Response.redirect(`${origin}/login?error=database_error`, 307);
      }
      customerId = created.id as string;
      customerName = created.name as string;
    }

    const sessionCookie = await createSessionCookieHeader({
      role: 'customer',
      customerId,
      email,
      name: customerName,
    });

    const headers = new Headers({ Location: `${origin}/dashboard` });
    headers.append('Set-Cookie', sessionCookie);
    headers.append('Set-Cookie', clearStateCookie);
    return new Response(null, { status: 307, headers });
  } catch {
    return Response.redirect(`${origin}/login?error=google_auth_failed`, 307);
  }
}
