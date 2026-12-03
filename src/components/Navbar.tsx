import Link from 'next/link';
import { RayAiLogo } from '@/components/RayAiLogo';

interface NavbarProps {
  active?: 'docs' | 'admin';
  rightSlot?: React.ReactNode;
}

export function Navbar({ active = 'docs', rightSlot }: NavbarProps) {
  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
        <Link href="/" className="flex items-center">
          <RayAiLogo size="sm" />
        </Link>

        {active === 'docs' ? (
          <nav className="flex items-center gap-2 sm:gap-6">
            <a
              href="#integrasi"
              className="rounded-lg px-2.5 py-1.5 text-sm font-medium text-slate-600 transition-colors hover:bg-slate-50 hover:text-slate-900"
            >
              Integrasi
            </a>
            <a
              href="#endpoint"
              className="rounded-lg px-2.5 py-1.5 text-sm font-medium text-slate-600 transition-colors hover:bg-slate-50 hover:text-slate-900"
            >
              Endpoint
            </a>
            <a
              href="#faq"
              className="rounded-lg px-2.5 py-1.5 text-sm font-medium text-slate-600 transition-colors hover:bg-slate-50 hover:text-slate-900"
            >
              FAQ
            </a>
            <span className="hidden items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-700 sm:inline-flex">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
              API Operational
            </span>
          </nav>
        ) : (
          <nav className="flex items-center gap-2 sm:gap-4">
            <Link
              href="/"
              className="rounded-lg px-3 py-1.5 text-sm font-medium text-slate-600 transition-colors hover:bg-slate-50 hover:text-slate-900"
            >
              Halaman Utama
            </Link>
            <Link
              href="/admin"
              className="rounded-lg bg-blue-50 px-3 py-1.5 text-sm font-medium text-blue-700"
            >
              Dashboard
            </Link>
            {rightSlot}
          </nav>
        )}
      </div>
    </header>
  );
}
