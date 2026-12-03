import { describe, it, expect } from 'vitest';
import { deriveKeyStatus, formatQuotaProgress } from '@/lib/key-status';

describe('admin UI key status & quota helpers', () => {
  const now = new Date('2026-12-02T12:00:00Z');

  it('derives active, disabled, expired, and quota_exceeded statuses accurately', () => {
    expect(
      deriveKeyStatus(
        {
          is_active: false,
          expires_at: null,
          max_requests: null,
          max_tokens: null,
          used_requests: 0,
          used_total_tokens: 0,
        },
        now
      )
    ).toBe('disabled');

    expect(
      deriveKeyStatus(
        {
          is_active: true,
          expires_at: '2026-12-02T11:59:59Z',
          max_requests: null,
          max_tokens: null,
          used_requests: 0,
          used_total_tokens: 0,
        },
        now
      )
    ).toBe('expired');

    expect(
      deriveKeyStatus(
        {
          is_active: true,
          expires_at: '2026-12-05T00:00:00Z',
          max_requests: 50,
          max_tokens: null,
          used_requests: 50,
          used_total_tokens: 0,
        },
        now
      )
    ).toBe('quota_exceeded');

    expect(
      deriveKeyStatus(
        {
          is_active: true,
          expires_at: '2026-12-05T00:00:00Z',
          max_requests: 50,
          max_tokens: 1000,
          used_requests: 12,
          used_total_tokens: 400,
        },
        now
      )
    ).toBe('active');
  });

  it('formats quota progress text and percentage clamped 0..100', () => {
    expect(formatQuotaProgress(25, 100)).toEqual({
      label: '25 / 100',
      percent: 25,
      unlimited: false,
    });
    expect(formatQuotaProgress(150, 100)).toEqual({
      label: '150 / 100',
      percent: 100,
      unlimited: false,
    });
    expect(formatQuotaProgress(42, null)).toEqual({
      label: '42 / ∞',
      percent: null,
      unlimited: true,
    });
  });
});
