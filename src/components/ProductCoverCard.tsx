import {
  Bot,
  Cloud,
  Code2,
  Film,
  KeyRound,
  Lock,
  Palette,
  Server,
  Sparkles,
  Wrench,
} from 'lucide-react';
import type { StoreCategory, StoreTheme } from '@/lib/store-catalog';

const THEME_CLASSES: Record<StoreTheme, string> = {
  emerald: 'from-slate-950 via-emerald-950 to-emerald-900',
  blue: 'from-slate-950 via-blue-950 to-sky-900',
  indigo: 'from-slate-950 via-indigo-950 to-blue-900',
  violet: 'from-slate-950 via-violet-950 to-fuchsia-950',
  rose: 'from-slate-950 via-rose-950 to-pink-950',
  amber: 'from-slate-950 via-amber-950 to-orange-950',
  cyan: 'from-slate-950 via-cyan-950 to-teal-900',
  slate: 'from-slate-950 via-slate-900 to-zinc-800',
};

const GLOW_CLASSES: Record<StoreTheme, string> = {
  emerald: 'bg-emerald-400/20',
  blue: 'bg-blue-400/25',
  indigo: 'bg-indigo-400/25',
  violet: 'bg-violet-400/25',
  rose: 'bg-rose-400/25',
  amber: 'bg-amber-400/25',
  cyan: 'bg-cyan-400/25',
  slate: 'bg-slate-400/20',
};

function renderCategoryIcon(category: StoreCategory, iconLabel: string) {
  const lower = iconLabel.toLowerCase();
  if (lower.includes('private') || lower.includes('chatgpt') || lower.includes('canva')) {
    return <Lock className="h-5 w-5 text-white/90" />;
  }
  if (lower.includes('api') || lower.includes('token') || lower.includes('muse')) {
    return <KeyRound className="h-5 w-5 text-white/90" />;
  }
  if (lower.includes('vps') || lower.includes('github')) {
    return <Server className="h-5 w-5 text-white/90" />;
  }
  if (lower.includes('cloud')) {
    return <Cloud className="h-5 w-5 text-white/90" />;
  }
  switch (category) {
    case 'AI Chat & Akun':
      return <Bot className="h-5 w-5 text-white/90" />;
    case 'API Token & Muse':
      return <Sparkles className="h-5 w-5 text-white/90" />;
    case 'Desain & Video':
      return lower.includes('capcut') || lower.includes('alight') ? (
        <Film className="h-5 w-5 text-white/90" />
      ) : (
        <Palette className="h-5 w-5 text-white/90" />
      );
    case 'VPS & Cloud':
      return <Code2 className="h-5 w-5 text-white/90" />;
    default:
      return <Wrench className="h-5 w-5 text-white/90" />;
  }
}

interface ProductCoverArtProps {
  title: string;
  iconLabel: string;
  category: StoreCategory;
  theme: StoreTheme;
  badge?: string | null;
  compact?: boolean;
}

export function ProductCoverArt({
  title,
  iconLabel,
  category,
  theme,
  badge,
  compact = false,
}: ProductCoverArtProps) {
  const gradient = THEME_CLASSES[theme] ?? THEME_CLASSES.blue;
  const glow = GLOW_CLASSES[theme] ?? GLOW_CLASSES.blue;

  return (
    <div
      className={`relative flex w-full flex-col justify-between overflow-hidden rounded-xl bg-linear-to-br ${gradient} ${
        compact ? 'aspect-square p-3 sm:p-4' : 'min-h-[210px] p-5 sm:min-h-[250px] sm:p-6'
      } text-white`}
    >
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute -top-8 -right-8 h-28 w-28 rounded-full blur-2xl ${glow}`}
      />
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute -bottom-10 -left-8 h-24 w-24 rounded-full blur-2xl ${glow}`}
      />

      <div className="relative flex items-center justify-between gap-2">
        <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-white/10 ring-1 ring-white/15 backdrop-blur-xs">
          {renderCategoryIcon(category, iconLabel)}
        </span>
        {badge && (
          <span className="rounded-full bg-white/15 px-2 py-0.5 text-[10px] font-semibold tracking-wide text-white ring-1 ring-white/20">
            {badge}
          </span>
        )}
      </div>

      <div className="relative mt-auto pt-3">
        <div
          className={`font-bold tracking-tight text-white ${
            compact ? 'line-clamp-2 text-sm sm:text-base' : 'text-xl sm:text-2xl'
          }`}
        >
          {iconLabel}
        </div>
        <div className="mt-0.5 truncate text-[10px] font-medium text-white/70 sm:text-xs">
          {compact ? category : title}
        </div>
      </div>
    </div>
  );
}
