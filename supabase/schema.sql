-- Ray AI (Geraikita) — Supabase PostgreSQL Schema
-- Jalankan file ini di Supabase SQL Editor.

create extension if not exists pgcrypto;

create table if not exists public.api_keys (
  id uuid primary key default gen_random_uuid(),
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

create index if not exists idx_api_keys_key_hash on public.api_keys(key_hash);
create index if not exists idx_usage_logs_key_created on public.usage_logs(api_key_id, created_at desc);
create index if not exists idx_usage_logs_created_at on public.usage_logs(created_at desc);

alter table public.api_keys enable row level security;
alter table public.usage_logs enable row level security;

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

revoke all on function public.record_api_key_usage(
  uuid, text, text, text, boolean, integer, integer, integer, integer, integer, text
) from public, anon, authenticated;
grant execute on function public.record_api_key_usage(
  uuid, text, text, text, boolean, integer, integer, integer, integer, integer, text
) to service_role;

revoke all on function public.reset_api_key_usage(uuid) from public, anon, authenticated;
grant execute on function public.reset_api_key_usage(uuid) to service_role;
