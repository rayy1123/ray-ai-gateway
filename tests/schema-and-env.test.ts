import { describe, it, expect, afterEach } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import {
  getUpstreamConfig,
  getSupabaseConfig,
  getAdminConfig,
  getGoogleOAuthConfig,
  getSmtpConfig,
} from '@/lib/env';

describe('env config', () => {
  const originalEnv = { ...process.env };
  afterEach(() => {
    process.env = { ...originalEnv };
  });

  it('throws clear error when required env vars are missing', () => {
    delete process.env.UPSTREAM_BASE_URL;
    expect(() => getUpstreamConfig()).toThrow(/UPSTREAM_BASE_URL/);
  });

  it('allows optional UPSTREAM_API_KEY when UPSTREAM_BASE_URL is set', () => {
    process.env.UPSTREAM_BASE_URL = 'https://ai.geraikita.com/v1';
    delete process.env.UPSTREAM_API_KEY;
    expect(getUpstreamConfig()).toEqual({
      baseUrl: 'https://ai.geraikita.com/v1',
      apiKey: null,
    });
  });

  it('normalizes trailing slash from UPSTREAM_BASE_URL', () => {
    process.env.UPSTREAM_BASE_URL = 'https://ai.geraikita.com/v1///';
    process.env.UPSTREAM_API_KEY = 'sk-upstream-test';
    expect(getUpstreamConfig()).toEqual({
      baseUrl: 'https://ai.geraikita.com/v1',
      apiKey: 'sk-upstream-test',
    });
  });

  it('reads supabase and admin configs', () => {
    process.env.SUPABASE_URL = 'https://proj.supabase.co';
    process.env.SUPABASE_SERVICE_ROLE_KEY = 'srk';
    process.env.ADMIN_PASSWORD = 'pw';
    process.env.ADMIN_SESSION_SECRET = 'sec';
    expect(getSupabaseConfig()).toEqual({
      url: 'https://proj.supabase.co',
      serviceRoleKey: 'srk',
    });
    expect(getAdminConfig()).toEqual({
      email: 'admin@rayai.id',
      password: 'pw',
      sessionSecret: 'sec',
    });

    process.env.ADMIN_EMAIL = 'Owner@RayAI.id';
    expect(getAdminConfig().email).toBe('owner@rayai.id');

    delete process.env.GOOGLE_CLIENT_ID;
    expect(getGoogleOAuthConfig()).toBeNull();
    process.env.GOOGLE_CLIENT_ID = 'gid';
    process.env.GOOGLE_CLIENT_SECRET = 'gsec';
    expect(getGoogleOAuthConfig()).toEqual({ clientId: 'gid', clientSecret: 'gsec' });

    delete process.env.SMTP_HOST;
    expect(getSmtpConfig()).toBeNull();
    process.env.SMTP_HOST = 'smtp.gmail.com';
    process.env.SMTP_PORT = '465';
    process.env.SMTP_USER = 'noreply@rayai.id';
    process.env.SMTP_PASS = 'app-pass';
    expect(getSmtpConfig()).toEqual({
      host: 'smtp.gmail.com',
      port: 465,
      secure: true,
      user: 'noreply@rayai.id',
      pass: 'app-pass',
      from: 'noreply@rayai.id',
    });
  });
});

describe('supabase schema.sql', () => {
  it('defines api_keys, usage_logs, RLS lockdown, and atomic RPCs', () => {
    const sql = fs.readFileSync(path.join(process.cwd(), 'supabase/schema.sql'), 'utf8');
    expect(sql).toMatch(/create table if not exists public\.api_keys/i);
    expect(sql).toMatch(/upstream_key_encrypted/i);
    expect(sql).toMatch(/upstream_key_prefix/i);
    expect(sql).toMatch(/create table if not exists public\.customers/i);
    expect(sql).toMatch(/create table if not exists public\.topup_orders/i);
    expect(sql).toMatch(/create table if not exists public\.email_otps/i);
    expect(sql).toMatch(/create table if not exists public\.usage_logs/i);
    expect(sql).toMatch(/grant select, insert, update, delete on table[\s\S]*to service_role/i);
    expect(sql).toMatch(/enable row level security/i);
    expect(sql).toMatch(/create or replace function public\.record_api_key_usage/i);
    expect(sql).toMatch(/create or replace function public\.reset_api_key_usage/i);
    expect(sql).toMatch(/create or replace function public\.approve_topup_order/i);
    expect(sql).toMatch(/revoke all on function public\.record_api_key_usage[\s\S]*from public, anon, authenticated/i);
    expect(sql).toMatch(/grant execute on function public\.record_api_key_usage[\s\S]*to service_role/i);
    expect(sql).toMatch(/revoke all on function public\.reset_api_key_usage[\s\S]*from public, anon, authenticated/i);
    expect(sql).toMatch(/grant execute on function public\.reset_api_key_usage[\s\S]*to service_role/i);
    expect(sql).toMatch(/revoke all on function public\.approve_topup_order[\s\S]*from public, anon, authenticated/i);
    expect(sql).toMatch(/grant execute on function public\.approve_topup_order[\s\S]*to service_role/i);
  });
});
