import Image from 'next/image';
import { formatRayPoints } from '@/lib/models-catalog';

type CoinSize = 'xs' | 'sm' | 'md' | 'lg';

const COIN_PIXELS: Record<CoinSize, number> = {
  xs: 14,
  sm: 18,
  md: 28,
  lg: 44,
};

const COIN_CLASSES: Record<CoinSize, string> = {
  xs: 'h-3.5 w-3.5',
  sm: 'h-[18px] w-[18px]',
  md: 'h-7 w-7',
  lg: 'h-11 w-11',
};

interface RayPointCoinProps {
  size?: CoinSize;
  className?: string;
}

/**
 * Renders the circular Ray-Point (RP) coin mark without text clipping.
 */
export function RayPointCoin({ size = 'sm', className = '' }: RayPointCoinProps) {
  const px = COIN_PIXELS[size];
  return (
    <Image
      src="/images/ray-point-coin.png"
      alt="RP"
      width={px}
      height={px}
      className={`inline-block shrink-0 rounded-full object-contain ${COIN_CLASSES[size]} ${className}`}
    />
  );
}

interface RayPointAmountProps {
  rp: number;
  size?: 'xs' | 'sm' | 'md';
  suffix?: string;
  className?: string;
}

/**
 * Displays a Ray-Point quantity paired with the RP coin emblem (or FREE badge).
 */
export function RayPointAmount({
  rp,
  size = 'xs',
  suffix = '',
  className = '',
}: RayPointAmountProps) {
  if (!Number.isFinite(rp) || rp <= 0) {
    return (
      <span
        className={`inline-flex items-center rounded bg-emerald-50 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-emerald-700 ${className}`}
      >
        FREE
      </span>
    );
  }

  return (
    <span className={`inline-flex items-center gap-1 font-mono ${className}`}>
      <RayPointCoin size={size} />
      <span>
        {formatRayPoints(rp)}
        {suffix}
      </span>
    </span>
  );
}
