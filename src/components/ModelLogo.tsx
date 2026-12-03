import type { ModelCatalogItem } from '@/lib/models-catalog';

export type ModelFamily = ModelCatalogItem['family'];
type LogoSize = 'xs' | 'sm' | 'md' | 'lg';

const WRAPPER_SIZE: Record<LogoSize, string> = {
  xs: 'h-5 w-5 rounded-md',
  sm: 'h-7 w-7 rounded-lg',
  md: 'h-9 w-9 rounded-xl',
  lg: 'h-12 w-12 rounded-2xl',
};

const SVG_SIZE: Record<LogoSize, string> = {
  xs: 'h-3.5 w-3.5',
  sm: 'h-4 w-4',
  md: 'h-5 w-5',
  lg: 'h-7 w-7',
};

/**
 * Infers model family from an arbitrary model ID string (e.g., from usage logs).
 */
export function inferModelFamily(modelId: string): ModelFamily {
  const id = modelId.toLowerCase();
  if (id.includes('claude')) return 'Claude';
  if (id.includes('gpt')) return 'GPT';
  if (id.includes('gemini')) return 'Gemini';
  if (id.includes('deepseek')) return 'DeepSeek';
  if (id.includes('glm')) return 'GLM';
  if (id.includes('kimi') || id.includes('moonshot')) return 'Kimi';
  if (id.includes('qwen')) return 'Qwen';
  if (id.includes('minimax')) return 'MiniMax';
  if (
    id.includes('mistral') ||
    id.includes('ministral') ||
    id.includes('magistral') ||
    id.includes('devstral')
  ) {
    return 'Mistral';
  }
  return 'Other';
}

interface ModelLogoProps {
  family?: ModelFamily;
  modelId?: string;
  size?: LogoSize;
  bare?: boolean;
  className?: string;
}

function renderBrandSvg(family: ModelFamily, modelId: string, svgClass: string) {
  const id = modelId.toLowerCase();

  if (family === 'Claude') {
    // Anthropic-inspired warm terracotta sunburst
    return (
      <svg viewBox="0 0 24 24" className={svgClass} aria-hidden="true">
        <g stroke="#D97757" strokeWidth="2.1" strokeLinecap="round">
          <line x1="12" y1="2.5" x2="12" y2="21.5" />
          <line x1="2.5" y1="12" x2="21.5" y2="12" />
          <line x1="5.2" y1="5.2" x2="18.8" y2="18.8" />
          <line x1="18.8" y1="5.2" x2="5.2" y2="18.8" />
        </g>
        <circle cx="12" cy="12" r="2.3" fill="#D97757" />
      </svg>
    );
  }

  if (family === 'GPT') {
    // OpenAI-inspired geometric hex knot
    return (
      <svg viewBox="0 0 24 24" fill="none" className={svgClass} aria-hidden="true">
        <circle cx="12" cy="12" r="8.2" stroke="#10A37F" strokeWidth="1.9" />
        <path
          d="M12 4.2v5.1l4.4 2.55M19.8 12l-4.4 2.55v5.1M12 19.8l-4.4-2.55V12.1M4.2 12l4.4-2.55V4.3"
          stroke="#10A37F"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <polygon points="12,9.3 14.3,10.65 14.3,13.35 12,14.7 9.7,13.35 9.7,10.65" fill="#10A37F" />
      </svg>
    );
  }

  if (family === 'Gemini') {
    // Google Gemini 4-point sparkle
    return (
      <svg viewBox="0 0 24 24" className={svgClass} aria-hidden="true">
        <defs>
          <linearGradient id="ray-gemini-grad" x1="2" y1="2" x2="22" y2="22" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#2563EB" />
            <stop offset="55%" stopColor="#6366F1" />
            <stop offset="100%" stopColor="#06B6D4" />
          </linearGradient>
        </defs>
        <path
          d="M12 2.2C12.9 7.8 16.2 11.1 21.8 12C16.2 12.9 12.9 16.2 12 21.8C11.1 16.2 7.8 12.9 2.2 12C7.8 11.1 11.1 7.8 12 2.2Z"
          fill="url(#ray-gemini-grad)"
        />
      </svg>
    );
  }

  if (family === 'DeepSeek') {
    // DeepSeek blue geometric whale/wave fin
    return (
      <svg viewBox="0 0 24 24" className={svgClass} aria-hidden="true">
        <path
          d="M4.2 14.5C4.2 9.8 8.1 6.2 13.1 6.2C16.6 6.2 19.3 8.1 20.4 10.8C18.6 10.2 16.9 10.8 15.8 12.1C15.1 10.1 13.4 9.1 11.4 9.5C9.4 9.9 8.1 11.7 8.4 13.7C8.7 15.6 10.6 16.9 12.7 16.9H19.4C18.1 19.1 15.6 20.3 12.5 20.3C7.7 20.3 4.2 17.8 4.2 14.5Z"
          fill="#2563EB"
        />
        <circle cx="14.2" cy="13.2" r="1.3" fill="#ffffff" />
      </svg>
    );
  }

  if (family === 'GLM') {
    // Zhipu GLM crisp indigo Z-prism
    return (
      <svg viewBox="0 0 24 24" className={svgClass} aria-hidden="true">
        <rect x="3" y="3" width="18" height="18" rx="5" fill="#4338CA" />
        <path
          d="M7.5 8.2H16.5L8.2 15.8H16.5"
          fill="none"
          stroke="#ffffff"
          strokeWidth="2.3"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    );
  }

  if (family === 'Kimi') {
    // Moonshot Kimi dark crescent + star
    return (
      <svg viewBox="0 0 24 24" className={svgClass} aria-hidden="true">
        <path
          d="M15.8 4.2A8.3 8.3 0 1 0 19.9 16.2A6.6 6.6 0 0 1 15.8 4.2Z"
          fill="#0F172A"
        />
        <circle cx="17.8" cy="7.2" r="1.8" fill="#3B82F6" />
      </svg>
    );
  }

  if (family === 'Qwen') {
    // Qwen violet star polygon
    return (
      <svg viewBox="0 0 24 24" className={svgClass} aria-hidden="true">
        <path
          d="M12 2.8L19.8 7.3V16.7L12 21.2L4.2 16.7V7.3L12 2.8Z"
          fill="#7C3AED"
        />
        <circle cx="12" cy="12" r="3.4" fill="#ffffff" />
        <path d="M13.3 13.3L17 17" stroke="#ffffff" strokeWidth="2.1" strokeLinecap="round" />
      </svg>
    );
  }

  if (family === 'MiniMax') {
    // MiniMax coral-rose dual wave
    return (
      <svg viewBox="0 0 24 24" className={svgClass} aria-hidden="true">
        <defs>
          <linearGradient id="ray-minimax-grad" x1="3" y1="6" x2="21" y2="18" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#E11D48" />
            <stop offset="100%" stopColor="#FB7185" />
          </linearGradient>
        </defs>
        <path
          d="M4 16V9.2C4 7.7 5.8 7 6.9 8.1L10.3 11.5L13.7 8.1C14.8 7 16.6 7.7 16.6 9.2V16M16.6 11.4L20 8V16"
          fill="none"
          stroke="url(#ray-minimax-grad)"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    );
  }

  if (family === 'Mistral') {
    // Mistral signature warm pixel grid M
    return (
      <svg viewBox="0 0 24 24" className={svgClass} aria-hidden="true">
        <rect x="3" y="4" width="4" height="3.5" fill="#FACC15" />
        <rect x="17" y="4" width="4" height="3.5" fill="#FACC15" />
        <rect x="3" y="7.5" width="7.5" height="3.5" fill="#FB923C" />
        <rect x="13.5" y="7.5" width="7.5" height="3.5" fill="#FB923C" />
        <rect x="3" y="11" width="18" height="3.5" fill="#F97316" />
        <rect x="3" y="14.5" width="4" height="3.5" fill="#EA580C" />
        <rect x="10" y="14.5" width="4" height="3.5" fill="#EA580C" />
        <rect x="17" y="14.5" width="4" height="3.5" fill="#EA580C" />
        <rect x="3" y="18" width="4" height="2.5" fill="#DC2626" />
        <rect x="17" y="18" width="4" height="2.5" fill="#DC2626" />
      </svg>
    );
  }

  if (id.includes('gemma')) {
    return (
      <svg viewBox="0 0 24 24" className={svgClass} aria-hidden="true">
        <polygon points="12,2.5 21,12 12,21.5 3,12" fill="#0EA5E9" />
        <polygon points="12,6.5 17,12 12,17.5 7,12" fill="#E0F2FE" />
      </svg>
    );
  }

  if (id.includes('nemotron')) {
    return (
      <svg viewBox="0 0 24 24" className={svgClass} aria-hidden="true">
        <rect x="3" y="4" width="18" height="16" rx="4" fill="#65A30D" />
        <path
          d="M6.5 12C8.7 8.8 14.2 8.2 17.5 11.8C15 15.2 9.8 15.6 7.8 12.6C9.5 10.9 12.7 11 14 12.5"
          fill="none"
          stroke="#ffffff"
          strokeWidth="1.9"
          strokeLinecap="round"
        />
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 24 24" className={svgClass} aria-hidden="true">
      <rect x="4" y="4" width="16" height="16" rx="4.5" fill="#475569" />
      <circle cx="12" cy="12" r="3.5" fill="#ffffff" />
    </svg>
  );
}

/**
 * Renders a brand icon tile for an AI model family or specific model ID.
 */
export function ModelLogo({
  family,
  modelId = '',
  size = 'sm',
  bare = false,
  className = '',
}: ModelLogoProps) {
  const resolvedFamily = family ?? inferModelFamily(modelId);
  const svg = renderBrandSvg(resolvedFamily, modelId, SVG_SIZE[size]);

  if (bare) {
    return <span className={`inline-flex shrink-0 items-center justify-center ${className}`}>{svg}</span>;
  }

  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center border border-slate-200/90 bg-white shadow-2xs ${WRAPPER_SIZE[size]} ${className}`}
    >
      {svg}
    </span>
  );
}
