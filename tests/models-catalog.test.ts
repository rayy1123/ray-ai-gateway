import { describe, it, expect } from 'vitest';
import {
  MODEL_CATALOG,
  applyPriceMarkup,
  formatUsd,
  formatIdrFromUsd,
  DEFAULT_MARKUP_PERCENT,
  DEFAULT_USD_TO_IDR,
} from '@/lib/models-catalog';

describe('Ray AI model catalog and +100% pricing markup', () => {
  it('contains all 79 models with zero geraikita links or GP units', () => {
    expect(MODEL_CATALOG.length).toBe(79);
    const serialized = JSON.stringify(MODEL_CATALOG);
    expect(serialized.toLowerCase()).not.toContain('geraikita');
    expect(serialized).not.toMatch(/\bGP\b/);
  });

  it('applies +100% markup (2x) cleanly and keeps FREE as 0', () => {
    expect(DEFAULT_MARKUP_PERCENT).toBe(100);
    expect(applyPriceMarkup(0.42, 100)).toBeCloseTo(0.84, 6);
    expect(applyPriceMarkup(1.68, 100)).toBeCloseTo(3.36, 6);
    expect(applyPriceMarkup(0.0054, 100)).toBeCloseTo(0.0108, 6);
    expect(applyPriceMarkup(0, 100)).toBe(0);

    const opus55 = MODEL_CATALOG.find((m) => m.id === 'claude-opus-5-5');
    expect(opus55).toBeDefined();
    expect(applyPriceMarkup(opus55!.baseInputUsdPer1M)).toBeCloseTo(0.84, 6);
    expect(applyPriceMarkup(opus55!.baseOutputUsdPer1M)).toBeCloseTo(3.36, 6);
    expect(applyPriceMarkup(opus55!.baseRequestUsd)).toBeCloseTo(0.0108, 6);
  });

  it('formats USD and IDR prices cleanly', () => {
    expect(formatUsd(0)).toBe('FREE');
    expect(formatUsd(0.84)).toBe('$0.84');
    expect(formatUsd(0.0108)).toBe('$0.0108');
    expect(formatIdrFromUsd(1, DEFAULT_USD_TO_IDR)).toContain('16.500');
  });
});
