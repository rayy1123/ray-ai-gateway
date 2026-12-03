import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { getSupabaseConfig } from '@/lib/env';

export interface CustomerRow {
  id: string;
  name: string;
  email: string;
  password_hash: string;
  balance_idr: number;
  created_at: string;
  updated_at: string;
}

export interface ApiKeyRow {
  id: string;
  customer_id?: string | null;
  name: string;
  notes: string | null;
  key_hash: string;
  key_prefix: string;
  upstream_key_encrypted?: string | null;
  upstream_key_prefix?: string | null;
  is_active: boolean;
  expires_at: string | null;
  max_requests: number | null;
  max_tokens: number | null;
  used_requests: number;
  used_prompt_tokens: number;
  used_completion_tokens: number;
  used_total_tokens: number;
  last_used_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface TopupOrderRow {
  id: string;
  customer_id: string;
  package_name: string;
  amount_idr: number;
  sender_name: string | null;
  notes: string | null;
  status: 'pending' | 'approved' | 'rejected';
  admin_note: string | null;
  created_at: string;
  updated_at: string;
}

export interface UsageLogRow {
  id: string;
  api_key_id: string;
  method: string;
  path: string;
  model: string | null;
  is_stream: boolean;
  status_code: number;
  prompt_tokens: number;
  completion_tokens: number;
  total_tokens: number;
  latency_ms: number;
  error_code: string | null;
  created_at: string;
}

export function getSupabaseAdmin(): SupabaseClient {
  const { url, serviceRoleKey } = getSupabaseConfig();
  return createClient(url, serviceRoleKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}
