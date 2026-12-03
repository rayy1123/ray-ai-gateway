import { useId } from 'react';

interface RayAiLogoProps {
  size?: 'sm' | 'md';
  showText?: boolean;
}

export function RayAiLogo({ size = 'md', showText = true }: RayAiLogoProps) {
  const gradId = useId();
  const dim = size === 'sm' ? 'h-8 w-8' : 'h-9 w-9';

  return (
    <span className="inline-flex items-center gap-2.5">
      <svg
        viewBox="0 0 36 36"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className={`${dim} shrink-0 shadow-xs rounded-xl`}
        aria-hidden="true"
      >
        <defs>
          <linearGradient id={gradId} x1="4" y1="3" x2="32" y2="33" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#2563EB" />
            <stop offset="100%" stopColor="#4F46E5" />
          </linearGradient>
        </defs>
        <rect width="36" height="36" rx="10" fill={`url(#${gradId})`} />
        <rect
          x="0.75"
          y="0.75"
          width="34.5"
          height="34.5"
          rx="9.25"
          stroke="white"
          strokeOpacity="0.18"
          strokeWidth="1.5"
        />
        <path
          d="M20.2 7.5L11.5 19.2H17.6L15.8 28.5L24.5 16.8H18.4L20.2 7.5Z"
          fill="white"
        />
        <circle cx="26.5" cy="9.5" r="1.75" fill="#93C5FD" />
      </svg>

      {showText && (
        <span className="flex items-baseline gap-1">
          <span className="text-lg font-bold tracking-tight text-slate-900">Ray</span>
          <span className="text-lg font-bold tracking-tight text-blue-600">AI</span>
        </span>
      )}
    </span>
  );
}
