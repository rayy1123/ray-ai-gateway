import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { hashApiKey } from '@/lib/crypto';
import { ADMIN_SESSION_COOKIE } from '@/lib/admin-auth';

const mockFrom = vi.fn();
const mockSendMail = vi.fn();

vi.mock('@/lib/supabase', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/supabase')>();
  return {
    ...actual,
    getSupabaseAdmin: () => ({
      from: mockFrom,
    }),
  };
});

vi.mock('nodemailer', () => ({
  default: {
    createTransport: () => ({
      sendMail: mockSendMail,
    }),
  },
}));

import { GET as googleAuthGet } from '@/app/api/auth/google/route';
import { POST as smtpRequestPost } from '@/app/api/auth/smtp/request/route';
import { POST as smtpVerifyPost } from '@/app/api/auth/smtp/verify/route';

describe('Google OAuth and SMTP OTP auth routes', () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    process.env.ADMIN_EMAIL = 'admin@rayai.id';
    process.env.ADMIN_PASSWORD = 'admin-pw';
    process.env.ADMIN_SESSION_SECRET = 'session-secret-0123456789abcdef';
    mockFrom.mockReset();
    mockSendMail.mockReset().mockResolvedValue({ messageId: 'msg-1' });
  });

  afterEach(() => {
    process.env = { ...originalEnv };
  });

  it('redirects /api/auth/google to login error when unconfigured and to Google when configured', async () => {
    delete process.env.GOOGLE_CLIENT_ID;
    const unconfRes = await googleAuthGet(new Request('https://ray.example.com/api/auth/google'));
    expect(unconfRes.status).toBe(307);
    expect(unconfRes.headers.get('location')).toContain('/login?error=google_not_configured');

    process.env.GOOGLE_CLIENT_ID = 'google-client-id-123';
    process.env.GOOGLE_CLIENT_SECRET = 'google-client-secret-456';
    const okRes = await googleAuthGet(new Request('https://ray.example.com/api/auth/google'));
    expect(okRes.status).toBe(307);
    expect(okRes.headers.get('location')).toContain('accounts.google.com/o/oauth2/v2/auth');
    expect(okRes.headers.get('set-cookie')).toContain('ray_oauth_state=');
  });

  it('sends hashed 6-digit OTP via SMTP and verifies OTP into customer session', async () => {
    process.env.SMTP_HOST = 'smtp.example.com';
    process.env.SMTP_PORT = '587';
    process.env.SMTP_USER = 'noreply@rayai.id';
    process.env.SMTP_PASS = 'smtp-pass';

    let storedCodeHash = '';
    mockFrom.mockImplementation((table: string) => {
      if (table === 'email_otps') {
        return {
          insert: (payload: { code_hash: string }) => {
            storedCodeHash = payload.code_hash;
            return { error: null };
          },
          select: () => ({
            eq: () => ({
              is: () => ({
                order: () => ({
                  limit: () => ({
                    maybeSingle: async () => ({
                      data: {
                        id: 'otp-1',
                        email: 'rina@example.com',
                        code_hash: storedCodeHash,
                        expires_at: new Date(Date.now() + 600_000).toISOString(),
                      },
                      error: null,
                    }),
                  }),
                }),
              }),
            }),
          }),
          update: () => ({
            eq: async () => ({ error: null }),
          }),
        };
      }
      return {
        select: () => ({
          eq: () => ({
            maybeSingle: async () => ({ data: null, error: null }),
          }),
        }),
        insert: () => ({
          select: () => ({
            single: async () => ({
              data: { id: 'cust-otp-1', name: 'Rina', email: 'rina@example.com' },
              error: null,
            }),
          }),
        }),
      };
    });

    const reqRes = await smtpRequestPost(
      new Request('https://ray.example.com/api/auth/smtp/request', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ email: 'rina@example.com' }),
      })
    );
    expect(reqRes.status).toBe(200);
    expect(mockSendMail).toHaveBeenCalledTimes(1);
    const mailHtml = String(mockSendMail.mock.calls[0][0].text ?? mockSendMail.mock.calls[0][0].html);
    const codeMatch = mailHtml.match(/\b(\d{6})\b/);
    expect(codeMatch).not.toBeNull();
    const sentOtp = codeMatch![1];
    expect(storedCodeHash).toBe(await hashApiKey(`otp:rina@example.com:${sentOtp}`));

    const verRes = await smtpVerifyPost(
      new Request('https://ray.example.com/api/auth/smtp/verify', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ email: 'rina@example.com', code: sentOtp, name: 'Rina' }),
      })
    );
    expect(verRes.status).toBe(200);
    expect(await verRes.json()).toEqual({ ok: true, redirectTo: '/dashboard' });
    expect(verRes.headers.get('set-cookie')).toContain(`${ADMIN_SESSION_COOKIE}=`);
  });
});
