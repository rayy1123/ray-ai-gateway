const BASE62 = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz';

function bytesToHex(bytes: Uint8Array): string {
  let out = '';
  for (let i = 0; i < bytes.length; i++) {
    out += bytes[i].toString(16).padStart(2, '0');
  }
  return out;
}

function hexToBytes(hex: string): Uint8Array | null {
  if (!/^[0-9a-f]+$/i.test(hex) || hex.length % 2 !== 0) {
    return null;
  }
  const out = new Uint8Array(hex.length / 2);
  for (let i = 0; i < out.length; i++) {
    out[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

function toBase64Url(str: string): string {
  const bytes = new TextEncoder().encode(str);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function fromBase64Url(b64: string): string | null {
  try {
    const padded = b64.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((b64.length + 3) % 4);
    const binary = atob(padded);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return new TextDecoder().decode(bytes);
  } catch {
    return null;
  }
}

export function constantTimeEqual(a: string, b: string): boolean {
  const enc = new TextEncoder();
  const aBytes = enc.encode(a);
  const bBytes = enc.encode(b);
  const maxLen = Math.max(aBytes.length, bBytes.length);
  let diff = aBytes.length ^ bBytes.length;
  for (let i = 0; i < maxLen; i++) {
    diff |= (aBytes[i] ?? 0) ^ (bBytes[i] ?? 0);
  }
  return diff === 0;
}

export async function hashApiKey(rawKey: string): Promise<string> {
  const data = new TextEncoder().encode(rawKey);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return bytesToHex(new Uint8Array(digest));
}

export function formatSecretPrefix(rawSecret: string): string {
  const trimmed = rawSecret.trim();
  const dashIdx = trimmed.indexOf('-');
  if (dashIdx > 0 && dashIdx < 8) {
    const prefix = trimmed.slice(0, dashIdx + 1);
    const body = trimmed.slice(dashIdx + 1);
    if (body.length <= 8) {
      return `${prefix}${body}`;
    }
    return `${prefix}${body.slice(0, 4)}...${body.slice(-4)}`;
  }
  if (trimmed.length <= 8) {
    return trimmed;
  }
  return `${trimmed.slice(0, 4)}...${trimmed.slice(-4)}`;
}

export function formatKeyPrefix(rawKey: string): string {
  return formatSecretPrefix(rawKey);
}

async function importAesKey(secret: string): Promise<CryptoKey> {
  const rawHash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(secret));
  return crypto.subtle.importKey('raw', rawHash, { name: 'AES-GCM' }, false, [
    'encrypt',
    'decrypt',
  ]);
}

export async function encryptSecret(plaintext: string, secret: string): Promise<string> {
  const iv = new Uint8Array(12);
  crypto.getRandomValues(iv);
  const key = await importAesKey(secret);
  const cipherBuf = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv },
    key,
    new TextEncoder().encode(plaintext)
  );
  return `v1.${bytesToHex(iv)}.${bytesToHex(new Uint8Array(cipherBuf))}`;
}

export async function decryptSecret(encrypted: string, secret: string): Promise<string> {
  const parts = encrypted.split('.');
  if (parts.length !== 3 || parts[0] !== 'v1') {
    throw new Error('Invalid encrypted secret format');
  }
  const iv = hexToBytes(parts[1]);
  const cipherBytes = hexToBytes(parts[2]);
  if (!iv || !cipherBytes || iv.length !== 12) {
    throw new Error('Malformed encrypted secret payload');
  }
  const key = await importAesKey(secret);
  const ivCopy = new Uint8Array(iv.length);
  ivCopy.set(iv);
  const cipherCopy = new Uint8Array(cipherBytes.length);
  cipherCopy.set(cipherBytes);
  const plainBuf = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: ivCopy },
    key,
    cipherCopy
  );
  return new TextDecoder().decode(plainBuf);
}

export async function hashPassword(password: string): Promise<string> {
  const salt = new Uint8Array(16);
  crypto.getRandomValues(salt);
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(password),
    'PBKDF2',
    false,
    ['deriveBits']
  );
  const derived = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt, iterations: 100_000, hash: 'SHA-256' },
    keyMaterial,
    256
  );
  return `pbkdf2.${bytesToHex(salt)}.${bytesToHex(new Uint8Array(derived))}`;
}

export async function verifyPassword(password: string, storedHash: string): Promise<boolean> {
  const parts = storedHash.split('.');
  if (parts.length !== 3 || parts[0] !== 'pbkdf2') {
    return false;
  }
  const salt = hexToBytes(parts[1]);
  const expectedHex = parts[2];
  if (!salt || !/^[0-9a-f]{64}$/i.test(expectedHex)) {
    return false;
  }
  const saltCopy = new Uint8Array(salt.length);
  saltCopy.set(salt);
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(password),
    'PBKDF2',
    false,
    ['deriveBits']
  );
  const derived = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt: saltCopy, iterations: 100_000, hash: 'SHA-256' },
    keyMaterial,
    256
  );
  return constantTimeEqual(bytesToHex(new Uint8Array(derived)), expectedHex.toLowerCase());
}

export function generateRayApiKey(length = 48): { rawKey: string; keyPrefix: string } {
  const chars: string[] = [];
  const limit = 248; // 248 = 62 * 4, avoids modulo bias
  while (chars.length < length) {
    const buf = new Uint8Array(length * 2);
    crypto.getRandomValues(buf);
    for (let i = 0; i < buf.length && chars.length < length; i++) {
      if (buf[i] < limit) {
        chars.push(BASE62[buf[i] % BASE62.length]);
      }
    }
  }
  const rawKey = `ray-${chars.join('')}`;
  return {
    rawKey,
    keyPrefix: formatKeyPrefix(rawKey),
  };
}

async function importHmacKey(secret: string): Promise<CryptoKey> {
  return crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign', 'verify']
  );
}

export type AuthSessionClaims =
  | { role: 'admin'; exp: number }
  | { role: 'customer'; customerId: string; email: string; name: string; exp: number };

export type AuthSessionInput =
  | { role: 'admin' }
  | { role: 'customer'; customerId: string; email: string; name: string };

export async function signAuthSession(
  input: AuthSessionInput,
  secret: string,
  ttlSeconds = 60 * 60 * 24 * 7
): Promise<string> {
  const claims: AuthSessionClaims =
    input.role === 'admin'
      ? { role: 'admin', exp: Date.now() + ttlSeconds * 1000 }
      : {
          role: 'customer',
          customerId: input.customerId,
          email: input.email,
          name: input.name,
          exp: Date.now() + ttlSeconds * 1000,
        };
  const payload = `v2.${toBase64Url(JSON.stringify(claims))}`;
  const key = await importHmacKey(secret);
  const sig = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(payload));
  return `${payload}.${bytesToHex(new Uint8Array(sig))}`;
}

export async function verifyAuthSession(
  token: string,
  secret: string,
  nowMs = Date.now()
): Promise<AuthSessionClaims | null> {
  const parts = token.split('.');
  if (parts.length === 4 && parts[0] === 'v2') {
    const [, encodedClaims, nonceOrExtra] = parts;
    void encodedClaims;
    void nonceOrExtra;
    return null;
  }

  if (parts.length === 3 && parts[0] === 'v2') {
    const [, encodedClaims, sigHex] = parts;
    const sigBytes = hexToBytes(sigHex);
    if (!sigBytes) return null;
    const key = await importHmacKey(secret);
    const sigCopy = new Uint8Array(sigBytes.length);
    sigCopy.set(sigBytes);
    const valid = await crypto.subtle.verify(
      'HMAC',
      key,
      sigCopy,
      new TextEncoder().encode(`v2.${encodedClaims}`)
    );
    if (!valid) return null;
    const decoded = fromBase64Url(encodedClaims);
    if (!decoded) return null;
    try {
      const claims = JSON.parse(decoded) as AuthSessionClaims;
      if (!claims || typeof claims.exp !== 'number' || claims.exp <= nowMs) {
        return null;
      }
      if (claims.role === 'admin') {
        return { role: 'admin', exp: claims.exp };
      }
      if (
        claims.role === 'customer' &&
        typeof claims.customerId === 'string' &&
        typeof claims.email === 'string' &&
        typeof claims.name === 'string'
      ) {
        return claims;
      }
      return null;
    } catch {
      return null;
    }
  }

  // Legacy admin token format: expMs.nonce.sigHex
  if (parts.length === 3) {
    const [expStr, nonce, sigHex] = parts;
    if (!/^\d+$/.test(expStr) || !/^[0-9a-f]{32}$/i.test(nonce)) {
      return null;
    }
    const expMs = Number(expStr);
    if (!Number.isFinite(expMs) || expMs <= nowMs) {
      return null;
    }
    const sigBytes = hexToBytes(sigHex);
    if (!sigBytes) return null;
    const key = await importHmacKey(secret);
    const sigCopy = new Uint8Array(sigBytes.length);
    sigCopy.set(sigBytes);
    const ok = await crypto.subtle.verify(
      'HMAC',
      key,
      sigCopy,
      new TextEncoder().encode(`${expStr}.${nonce}`)
    );
    return ok ? { role: 'admin', exp: expMs } : null;
  }

  return null;
}

export async function signAdminSession(secret: string, ttlSeconds = 60 * 60 * 24 * 7): Promise<string> {
  return signAuthSession({ role: 'admin' }, secret, ttlSeconds);
}

export async function verifyAdminSession(
  token: string,
  secret: string,
  nowMs = Date.now()
): Promise<boolean> {
  const claims = await verifyAuthSession(token, secret, nowMs);
  return claims?.role === 'admin';
}
