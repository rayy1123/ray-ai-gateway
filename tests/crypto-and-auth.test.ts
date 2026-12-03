import { describe, it, expect, afterEach } from 'vitest';
import {
  hashApiKey,
  generateRayApiKey,
  formatKeyPrefix,
  formatSecretPrefix,
  encryptSecret,
  decryptSecret,
  hashPassword,
  verifyPassword,
  constantTimeEqual,
  signAdminSession,
  verifyAdminSession,
  signAuthSession,
  verifyAuthSession,
} from '@/lib/crypto';
import {
  ADMIN_SESSION_COOKIE,
  verifyAdminCookieValue,
  createAdminCookieHeader,
  clearAdminCookieHeader,
} from '@/lib/admin-auth';

describe('crypto helpers', () => {
  it('generates ray- prefixed keys with masked prefix and deterministic SHA-256 hash', async () => {
    const { rawKey, keyPrefix } = generateRayApiKey();
    expect(rawKey).toMatch(/^ray-[A-Za-z0-9]{40,}$/);
    expect(keyPrefix).toMatch(/^ray-[A-Za-z0-9]{4}\.\.\.[A-Za-z0-9]{4}$/);
    expect(formatKeyPrefix(rawKey)).toBe(keyPrefix);

    const h1 = await hashApiKey(rawKey);
    const h2 = await hashApiKey(rawKey);
    expect(h1).toMatch(/^[0-9a-f]{64}$/);
    expect(h1).toBe(h2);
  });

  it('signs and verifies admin session tokens with expiry and tamper checks', async () => {
    const secret = 'super-secret-signing-key';
    const token = await signAdminSession(secret, 60);
    expect(await verifyAdminSession(token, secret, Date.now())).toBe(true);
    expect(await verifyAdminSession(token, 'wrong-secret', Date.now())).toBe(false);
    expect(await verifyAdminSession(token + 'x', secret, Date.now())).toBe(false);
    expect(await verifyAdminSession(token, secret, Date.now() + 120_000)).toBe(false);
  });

  it('compares strings in constant time', () => {
    expect(constantTimeEqual('abc123', 'abc123')).toBe(true);
    expect(constantTimeEqual('abc123', 'abc124')).toBe(false);
    expect(constantTimeEqual('abc', 'abcd')).toBe(false);
  });

  it('encrypts and decrypts per-key upstream secrets with AES-GCM and masks prefix', async () => {
    const secret = 'session-secret-for-aes-gcm-32chars';
    const rawUpstream = 'gk-buyer-unique-secret-987654321';
    expect(formatSecretPrefix(rawUpstream)).toBe('gk-buye...4321');

    const encrypted = await encryptSecret(rawUpstream, secret);
    expect(encrypted).not.toContain(rawUpstream);
    expect(await decryptSecret(encrypted, secret)).toBe(rawUpstream);
    await expect(decryptSecret(encrypted, 'wrong-secret')).rejects.toThrow();
  });

  it('hashes and verifies customer passwords with PBKDF2 and signs role-scoped sessions', async () => {
    const pwHash = await hashPassword('CustomerPass123!');
    expect(pwHash).toMatch(/^pbkdf2\./);
    expect(await verifyPassword('CustomerPass123!', pwHash)).toBe(true);
    expect(await verifyPassword('WrongPass', pwHash)).toBe(false);

    const secret = 'session-secret-for-roles-32chars!!';
    const custToken = await signAuthSession(
      { role: 'customer', customerId: 'cust-1', email: 'budi@mail.com', name: 'Budi' },
      secret,
      3600
    );
    const verified = await verifyAuthSession(custToken, secret);
    expect(verified).toMatchObject({
      role: 'customer',
      customerId: 'cust-1',
      email: 'budi@mail.com',
      name: 'Budi',
    });
    expect(await verifyAdminSession(custToken, secret)).toBe(false);

    const adminToken = await signAuthSession({ role: 'admin' }, secret, 3600);
    expect(await verifyAuthSession(adminToken, secret)).toMatchObject({ role: 'admin' });
    expect(await verifyAdminSession(adminToken, secret)).toBe(true);
  });
});

describe('admin cookie auth', () => {
  const originalEnv = { ...process.env };
  afterEach(() => {
    process.env = { ...originalEnv };
  });

  it('creates HttpOnly cookie headers and verifies valid session values', async () => {
    process.env.ADMIN_PASSWORD = 'pw';
    process.env.ADMIN_SESSION_SECRET = 'admin-secret-123456';

    const setHeader = await createAdminCookieHeader(3600);
    expect(setHeader).toContain(`${ADMIN_SESSION_COOKIE}=`);
    expect(setHeader).toContain('HttpOnly');
    expect(setHeader).toContain('SameSite=Lax');

    const tokenValue = setHeader.split(';')[0].slice(`${ADMIN_SESSION_COOKIE}=`.length);
    expect(await verifyAdminCookieValue(tokenValue)).toBe(true);
    expect(await verifyAdminCookieValue('tampered.value')).toBe(false);
    expect(await verifyAdminCookieValue(undefined)).toBe(false);

    const clearHeader = clearAdminCookieHeader();
    expect(clearHeader).toContain(`${ADMIN_SESSION_COOKIE}=;`);
    expect(clearHeader).toContain('Max-Age=0');
  });
});
