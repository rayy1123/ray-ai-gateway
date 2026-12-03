export interface UpstreamConfig {
  baseUrl: string;
  apiKey: string | null;
}

export interface SupabaseConfig {
  url: string;
  serviceRoleKey: string;
}

export interface AdminConfig {
  email: string;
  password: string;
  sessionSecret: string;
}

export interface GoogleOAuthConfig {
  clientId: string;
  clientSecret: string;
}

export interface SmtpConfig {
  host: string;
  port: number;
  secure: boolean;
  user: string;
  pass: string;
  from: string;
}

function requireEnv(name: string): string {
  const value = process.env[name]?.trim();
  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value;
}

export function getUpstreamConfig(): UpstreamConfig {
  const rawBaseUrl = requireEnv('UPSTREAM_BASE_URL');
  const apiKey = process.env.UPSTREAM_API_KEY?.trim() || null;
  return {
    baseUrl: rawBaseUrl.replace(/\/+$/, ''),
    apiKey,
  };
}

export function getSupabaseConfig(): SupabaseConfig {
  return {
    url: requireEnv('SUPABASE_URL').replace(/\/+$/, ''),
    serviceRoleKey: requireEnv('SUPABASE_SERVICE_ROLE_KEY'),
  };
}

export function getAdminConfig(): AdminConfig {
  return {
    email: (process.env.ADMIN_EMAIL?.trim() || 'admin@rayai.id').toLowerCase(),
    password: requireEnv('ADMIN_PASSWORD'),
    sessionSecret: requireEnv('ADMIN_SESSION_SECRET'),
  };
}

export function getSessionSecret(): string {
  return requireEnv('ADMIN_SESSION_SECRET');
}

export function getGoogleOAuthConfig(): GoogleOAuthConfig | null {
  const clientId = process.env.GOOGLE_CLIENT_ID?.trim();
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET?.trim();
  if (!clientId || !clientSecret) {
    return null;
  }
  return { clientId, clientSecret };
}

export function getSmtpConfig(): SmtpConfig | null {
  const host = process.env.SMTP_HOST?.trim();
  const user = process.env.SMTP_USER?.trim();
  const pass = process.env.SMTP_PASS?.trim();
  if (!host || !user || !pass) {
    return null;
  }
  const portRaw = Number(process.env.SMTP_PORT ?? '587');
  const port = Number.isFinite(portRaw) && portRaw > 0 ? Math.floor(portRaw) : 587;
  const secure = process.env.SMTP_SECURE === 'true' || port === 465;
  const from = process.env.SMTP_FROM?.trim() || user;
  return { host, port, secure, user, pass, from };
}
