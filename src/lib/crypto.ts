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

export async function signAdminSession(secret: string, ttlSeconds = 60 * 60 * 24 * 7): Promise<string> {
  const expMs = Date.now() + ttlSeconds * 1000;
  const nonceBytes = new Uint8Array(16);
  crypto.getRandomValues(nonceBytes);
  const payload = `${expMs}.${bytesToHex(nonceBytes)}`;
  const key = await importHmacKey(secret);
  const sig = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(payload));
  return `${payload}.${bytesToHex(new Uint8Array(sig))}`;
}

export async function verifyAdminSession(
  token: string,
  secret: string,
  nowMs = Date.now()
): Promise<boolean> {
  const parts = token.split('.');
  if (parts.length !== 3) {
    return false;
  }
  const [expStr, nonce, sigHex] = parts;
  if (!/^\d+$/.test(expStr) || !/^[0-9a-f]{32}$/i.test(nonce)) {
    return false;
  }
  const expMs = Number(expStr);
  if (!Number.isFinite(expMs) || expMs <= nowMs) {
    return false;
  }
  const sigBytes = hexToBytes(sigHex);
  if (!sigBytes) {
    return false;
  }
  const key = await importHmacKey(secret);
  const payload = `${expStr}.${nonce}`;
  const sigCopy = new Uint8Array(sigBytes.length);
  sigCopy.set(sigBytes);
  return crypto.subtle.verify('HMAC', key, sigCopy, new TextEncoder().encode(payload));
}
