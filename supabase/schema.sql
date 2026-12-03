-- Ray AI (by Ratechs) — Supabase PostgreSQL Schema
-- Jalankan seluruh isi file ini di Supabase SQL Editor.

create extension if not exists pgcrypto;

create table if not exists public.customers (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  email text not null unique,
  password_hash text,
  auth_provider text not null default 'email',
  email_verified boolean not null default false,
  balance_idr bigint not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint customers_balance_non_negative check (balance_idr >= 0)
);

alter table public.customers alter column password_hash drop not null;
alter table public.customers add column if not exists auth_provider text not null default 'email';
alter table public.customers add column if not exists email_verified boolean not null default false;

create table if not exists public.api_keys (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid references public.customers(id) on delete set null,
  name text not null,
  notes text,
  key_hash text not null unique,
  key_prefix text not null,
  upstream_key_encrypted text,
  upstream_key_prefix text,
  is_active boolean not null default true,
  expires_at timestamptz,
  max_requests bigint,
  max_tokens bigint,
  used_requests bigint not null default 0,
  used_prompt_tokens bigint not null default 0,
  used_completion_tokens bigint not null default 0,
  used_total_tokens bigint not null default 0,
  last_used_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint api_keys_max_requests_non_negative check (max_requests is null or max_requests >= 0),
  constraint api_keys_max_tokens_non_negative check (max_tokens is null or max_tokens >= 0)
);

alter table public.api_keys add column if not exists upstream_key_encrypted text;
alter table public.api_keys add column if not exists upstream_key_prefix text;
alter table public.api_keys add column if not exists customer_id uuid references public.customers(id) on delete set null;

create table if not exists public.topup_orders (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.customers(id) on delete cascade,
  package_name text not null,
  amount_idr bigint not null,
  sender_name text,
  notes text,
  status text not null default 'pending',
  admin_note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint topup_orders_amount_positive check (amount_idr > 0),
  constraint topup_orders_status_valid check (status in ('pending', 'approved', 'rejected'))
);

create table if not exists public.usage_logs (
  id uuid primary key default gen_random_uuid(),
  api_key_id uuid not null references public.api_keys(id) on delete cascade,
  method text not null,
  path text not null,
  model text,
  is_stream boolean not null default false,
  status_code integer not null,
  prompt_tokens integer not null default 0,
  completion_tokens integer not null default 0,
  total_tokens integer not null default 0,
  latency_ms integer not null default 0,
  error_code text,
  created_at timestamptz not null default now()
);

create table if not exists public.email_otps (
  id uuid primary key default gen_random_uuid(),
  email text not null,
  code_hash text not null,
  expires_at timestamptz not null,
  used_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists idx_customers_email on public.customers(email);
create index if not exists idx_email_otps_email_created on public.email_otps(email, created_at desc);
create index if not exists idx_api_keys_key_hash on public.api_keys(key_hash);
create index if not exists idx_api_keys_customer_id on public.api_keys(customer_id);
create index if not exists idx_topup_orders_customer_created on public.topup_orders(customer_id, created_at desc);
create index if not exists idx_topup_orders_status_created on public.topup_orders(status, created_at desc);
create index if not exists idx_usage_logs_key_created on public.usage_logs(api_key_id, created_at desc);
create index if not exists idx_usage_logs_created_at on public.usage_logs(created_at desc);

alter table public.customers enable row level security;
alter table public.api_keys enable row level security;
alter table public.topup_orders enable row level security;
alter table public.usage_logs enable row level security;
alter table public.email_otps enable row level security;

revoke all on table public.customers, public.api_keys, public.topup_orders, public.usage_logs, public.email_otps from anon, authenticated;
grant select, insert, update, delete on table public.customers, public.api_keys, public.topup_orders, public.usage_logs, public.email_otps to service_role;

create or replace function public.record_api_key_usage(
  p_api_key_id uuid,
  p_method text,
  p_path text,
  p_model text,
  p_is_stream boolean,
  p_status_code integer,
  p_prompt_tokens integer default 0,
  p_completion_tokens integer default 0,
  p_total_tokens integer default 0,
  p_latency_ms integer default 0,
  p_error_code text default null
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_prompt integer := greatest(coalesce(p_prompt_tokens, 0), 0);
  v_completion integer := greatest(coalesce(p_completion_tokens, 0), 0);
  v_total integer := greatest(coalesce(p_total_tokens, v_prompt + v_completion), 0);
begin
  update public.api_keys
  set
    used_requests = used_requests + 1,
    used_prompt_tokens = used_prompt_tokens + v_prompt,
    used_completion_tokens = used_completion_tokens + v_completion,
    used_total_tokens = used_total_tokens + v_total,
    last_used_at = now(),
    updated_at = now()
  where id = p_api_key_id;

  insert into public.usage_logs (
    api_key_id,
    method,
    path,
    model,
    is_stream,
    status_code,
    prompt_tokens,
    completion_tokens,
    total_tokens,
    latency_ms,
    error_code
  )
  values (
    p_api_key_id,
    p_method,
    p_path,
    p_model,
    coalesce(p_is_stream, false),
    p_status_code,
    v_prompt,
    v_completion,
    v_total,
    greatest(coalesce(p_latency_ms, 0), 0),
    p_error_code
  );
end;
$$;

create or replace function public.reset_api_key_usage(
  p_api_key_id uuid
)
returns setof public.api_keys
language plpgsql
security definer
set search_path = public
as $$
begin
  return query
  update public.api_keys
  set
    used_requests = 0,
    used_prompt_tokens = 0,
    used_completion_tokens = 0,
    used_total_tokens = 0,
    updated_at = now()
  where id = p_api_key_id
  returning *;
end;
$$;

create or replace function public.approve_topup_order(
  p_order_id uuid,
  p_admin_note text default null
)
returns setof public.topup_orders
language plpgsql
security definer
set search_path = public
as $$
declare
  v_order public.topup_orders;
begin
  update public.topup_orders
  set
    status = 'approved',
    admin_note = coalesce(p_admin_note, admin_note),
    updated_at = now()
  where id = p_order_id
    and status = 'pending'
  returning * into v_order;

  if not found then
    return;
  end if;

  update public.customers
  set
    balance_idr = balance_idr + v_order.amount_idr,
    updated_at = now()
  where id = v_order.customer_id;

  return next v_order;
end;
$$;

revoke all on function public.record_api_key_usage(
  uuid, text, text, text, boolean, integer, integer, integer, integer, integer, text
) from public, anon, authenticated;
grant execute on function public.record_api_key_usage(
  uuid, text, text, text, boolean, integer, integer, integer, integer, integer, text
) to service_role;

revoke all on function public.reset_api_key_usage(uuid) from public, anon, authenticated;
grant execute on function public.reset_api_key_usage(uuid) to service_role;

revoke all on function public.approve_topup_order(uuid, text) from public, anon, authenticated;
grant execute on function public.approve_topup_order(uuid, text) to service_role;
