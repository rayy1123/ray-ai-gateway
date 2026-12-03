import { getGoogleOAuthConfig } from '@/lib/env';

export const OAUTH_STATE_COOKIE = 'ray_oauth_state';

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
  const googleCfg = getGoogleOAuthConfig();

  if (!googleCfg) {
    return Response.redirect(`${origin}/login?error=google_not_configured`, 307);
  }

  const stateBytes = new Uint8Array(16);
  crypto.getRandomValues(stateBytes);
  const state = Array.from(stateBytes, (b) => b.toString(16).padStart(2, '0')).join('');

  const authUrl = new URL('https://accounts.google.com/o/oauth2/v2/auth');
  authUrl.searchParams.set('client_id', googleCfg.clientId);
  authUrl.searchParams.set('redirect_uri', `${origin}/api/auth/google/callback`);
  authUrl.searchParams.set('response_type', 'code');
  authUrl.searchParams.set('scope', 'openid email profile');
  authUrl.searchParams.set('state', state);
  authUrl.searchParams.set('prompt', 'select_account');

  const securePart = process.env.NODE_ENV === 'production' ? '; Secure' : '';
  return new Response(null, {
    status: 307,
    headers: {
      Location: authUrl.toString(),
      'Set-Cookie': `${OAUTH_STATE_COOKIE}=${state}; Path=/; HttpOnly; SameSite=Lax; Max-Age=600${securePart}`,
    },
  });
}
