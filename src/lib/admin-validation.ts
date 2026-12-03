import { encryptSecret, formatSecretPrefix } from '@/lib/crypto';
import { getSessionSecret } from '@/lib/env';

export async function buildEncryptedUpstreamFields(
  rawUpstreamKey: unknown
): Promise<{ upstream_key_encrypted: string; upstream_key_prefix: string } | null> {
  if (typeof rawUpstreamKey !== 'string') {
    return null;
  }
  const trimmed = rawUpstreamKey.trim();
  if (!trimmed) {
    return null;
  }
  return {
    upstream_key_encrypted: await encryptSecret(trimmed, getSessionSecret()),
    upstream_key_prefix: formatSecretPrefix(trimmed),
  };
}

export function parseOptionalNonNegativeInt(
  value: unknown,
  fieldName: string
): { ok: true; value: number | null } | { ok: false; error: string } {
  if (value === undefined || value === null || value === '') {
    return { ok: true, value: null };
  }
  const num = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(num) || !Number.isInteger(num) || num < 0) {
    return { ok: false, error: `${fieldName} harus berupa bilangan bulat >= 0.` };
  }
  return { ok: true, value: num };
}

export function parseOptionalExpiresAt(
  value: unknown
): { ok: true; value: string | null } | { ok: false; error: string } {
  if (value === undefined || value === null || value === '') {
    return { ok: true, value: null };
  }
  if (typeof value !== 'string') {
    return { ok: false, error: 'expiresAt harus berupa format tanggal ISO yang valid.' };
  }
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return { ok: false, error: 'expiresAt bukan tanggal yang valid.' };
  }
  return { ok: true, value: date.toISOString() };
}
