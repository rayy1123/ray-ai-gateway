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

export interface StoreProductRow {
  id: string;
  slug: string;
  title: string;
  category: string;
  badge: string | null;
  delivery_type: 'instant' | 'manual';
  delivery_estimate: string;
  base_price_idr: number;
  sell_price_idr: number;
  compare_at_idr: number | null;
  stock: number;
  sold_count: number;
  rating: number;
  review_count: number;
  is_flash_sale: boolean;
  is_active: boolean;
  requires_customer_input: string | null;
  warranty_days: number;
  description: string;
  theme: string;
  icon_label: string;
  created_at: string;
  updated_at: string;
}

export type StoreOrderStatus =
  | 'awaiting_verification'
  | 'processing'
  | 'delivered'
  | 'rejected'
  | 'warranty_requested'
  | 'warranty_resolved';

export interface StoreOrderRow {
  id: string;
  invoice_code: string;
  customer_id: string | null;
  product_slug: string;
  product_title: string;
  quantity: number;
  unit_price_idr: number;
  total_price_idr: number;
  buyer_name: string;
  buyer_email: string;
  buyer_contact: string;
  buyer_input: string | null;
  payment_sender: string | null;
  payment_note: string | null;
  status: StoreOrderStatus;
  delivery_payload: string | null;
  admin_note: string | null;
  warranty_claim_note: string | null;
  warranty_requested_at: string | null;
  created_at: string;
  updated_at: string;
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
