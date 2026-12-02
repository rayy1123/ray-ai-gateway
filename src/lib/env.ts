export interface UpstreamConfig {
  baseUrl: string;
  apiKey: string;
}

export interface SupabaseConfig {
  url: string;
  serviceRoleKey: string;
}

export interface AdminConfig {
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
  const apiKey = requireEnv('UPSTREAM_API_KEY');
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
    password: requireEnv('ADMIN_PASSWORD'),
    sessionSecret: requireEnv('ADMIN_SESSION_SECRET'),
  };
}
