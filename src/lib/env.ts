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
