import Image from 'next/image';

interface RayAiLogoProps {
  size?: 'sm' | 'md';
  showByline?: boolean;
}

export function RayAiLogo({ size = 'md', showByline = true }: RayAiLogoProps) {
  const heightClass = size === 'sm' ? 'h-8' : 'h-10';

  return (
    <span className="inline-flex items-center gap-2.5">
      <Image
        src="/images/ray-ai-logo.png"
        alt="Ray AI"
        width={156}
        height={44}
        priority
        className={`${heightClass} w-auto object-contain`}
      />
      {showByline && (
        <span className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-semibold tracking-tight text-slate-600">
          by Ratechs
        </span>
      )}
    </span>
  );
}
