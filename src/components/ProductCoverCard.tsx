import Image from 'next/image';
import {
  resolveStoreProductImage,
  type StoreCategory,
  type StoreTheme,
} from '@/lib/store-catalog';

interface ProductCoverArtProps {
  slug?: string;
  title: string;
  iconLabel: string;
  category: StoreCategory;
  theme: StoreTheme;
  badge?: string | null;
  compact?: boolean;
}

export function ProductCoverArt({
  slug = '',
  title,
  category,
  badge,
  compact = false,
}: ProductCoverArtProps) {
  const imageSrc = resolveStoreProductImage(slug || title, category);

  return (
    <div
      className={`relative aspect-square w-full overflow-hidden rounded-xl bg-slate-950 ${
        compact ? '' : 'mx-auto max-w-[360px]'
      }`}
    >
      <Image
        src={imageSrc}
        alt={title}
        fill
        sizes={compact ? '(max-width: 640px) 46vw, 240px' : '(max-width: 1024px) 90vw, 360px'}
        className="object-cover transition-transform duration-300 group-hover:scale-105"
      />

      {badge && (
        <span className="absolute top-2.5 right-2.5 rounded-full bg-slate-950/65 px-2.5 py-0.5 text-[10px] font-semibold tracking-wide text-white ring-1 ring-white/25 backdrop-blur-xs">
          {badge}
        </span>
      )}
    </div>
  );
}
