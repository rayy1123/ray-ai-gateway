import Link from 'next/link';
import { Zap } from 'lucide-react';

interface NavbarProps {
  active?: 'docs' | 'admin';
  rightSlot?: React.ReactNode;
}

export function Navbar({ active = 'docs', rightSlot }: NavbarProps) {
  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
        <Link href="/" className="flex items-center gap-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-600 text-white shadow-xs">
            <Zap className="h-4 w-4" />
          </span>
          <span className="text-base font-semibold tracking-tight text-slate-900">
            Ray AI
          </span>
          <span className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-xs font-medium text-slate-600">
            by Geraikita
          </span>
        </Link>

        <nav className="flex items-center gap-2 sm:gap-4">
          <Link
            href="/"
            className={`rounded-lg px-3 py-1.5 text-sm font-medium transition-colors ${
              active === 'docs'
                ? 'bg-slate-100 text-slate-900'
                : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
            }`}
          >
            Panduan Integrasi
          </Link>
          <Link
            href="/admin"
            className={`rounded-lg px-3 py-1.5 text-sm font-medium transition-colors ${
              active === 'admin'
                ? 'bg-blue-50 text-blue-700'
                : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
            }`}
          >
            Dashboard Admin
          </Link>
          {rightSlot}
        </nav>
      </div>
    </header>
  );
}
