export type DerivedKeyStatus = 'active' | 'disabled' | 'expired' | 'quota_exceeded';

export interface KeyStatusSubject {
  is_active: boolean;
  expires_at: string | null;
  max_requests: number | null;
  max_tokens: number | null;
  used_requests: number;
  used_total_tokens: number;
}

export function deriveKeyStatus(key: KeyStatusSubject, now = new Date()): DerivedKeyStatus {
  if (!key.is_active) {
    return 'disabled';
  }
  if (key.expires_at) {
    const expiresMs = new Date(key.expires_at).getTime();
    if (Number.isFinite(expiresMs) && expiresMs <= now.getTime()) {
      return 'expired';
    }
  }
  if (key.max_requests !== null && key.used_requests >= key.max_requests) {
    return 'quota_exceeded';
  }
  if (key.max_tokens !== null && key.used_total_tokens >= key.max_tokens) {
    return 'quota_exceeded';
  }
  return 'active';
}

export function formatCompactNumber(value: number): string {
  return new Intl.NumberFormat('id-ID').format(value);
}

export function formatQuotaProgress(
  used: number,
  max: number | null
): { label: string; percent: number | null; unlimited: boolean } {
  const safeUsed = Math.max(0, Number(used) || 0);
  if (max === null || max === undefined) {
    return {
      label: `${formatCompactNumber(safeUsed)} / ∞`,
      percent: null,
      unlimited: true,
    };
  }
  const safeMax = Math.max(0, Number(max) || 0);
  const percent = safeMax === 0 ? 100 : Math.min(100, Math.round((safeUsed / safeMax) * 100));
  return {
    label: `${formatCompactNumber(safeUsed)} / ${formatCompactNumber(safeMax)}`,
    percent,
    unlimited: false,
  };
}
