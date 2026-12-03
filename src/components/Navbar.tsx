import Link from 'next/link';
import { RayAiLogo } from '@/components/RayAiLogo';

interface NavbarProps {
  active?: 'docs' | 'customer' | 'admin' | 'auth';
  rightSlot?: React.ReactNode;
}

export function Navbar({ active = 'docs', rightSlot }: NavbarProps) {
  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
        <Link href="/" className="flex shrink-0 items-center">
          <RayAiLogo size="sm" />
        </Link>

        {active === 'docs' || active === 'auth' ? (
          <nav className="flex items-center gap-1 sm:gap-2.5">
            <Link
              href="/#models"
              className="hidden rounded-lg px-2.5 py-1.5 text-sm font-medium text-slate-600 transition-colors hover:bg-slate-50 hover:text-slate-900 sm:inline-block"
            >
              Model &amp; Harga
            </Link>
            <Link
              href="/cek-saldo"
              className="hidden rounded-lg px-2.5 py-1.5 text-sm font-medium text-slate-600 transition-colors hover:bg-slate-50 hover:text-slate-900 md:inline-block"
            >
              Cek Kuota
            </Link>
            <Link
              href="/status"
              className="hidden rounded-lg px-2.5 py-1.5 text-sm font-medium text-slate-600 transition-colors hover:bg-slate-50 hover:text-slate-900 md:inline-block"
            >
              Status
            </Link>
            <Link
              href="/#integrasi"
              className="hidden rounded-lg px-2.5 py-1.5 text-sm font-medium text-slate-600 transition-colors hover:bg-slate-50 hover:text-slate-900 lg:inline-block"
            >
              Integrasi
            </Link>
            <Link
              href="/register"
              className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50"
            >
              Daftar
            </Link>
            <Link
              href="/login"
              className="rounded-lg bg-blue-600 px-3.5 py-1.5 text-sm font-semibold text-white shadow-2xs transition-colors hover:bg-blue-700"
            >
              Login
            </Link>
          </nav>
        ) : active === 'customer' ? (
          <nav className="flex items-center gap-2 sm:gap-4">
            <Link
              href="/"
              className="rounded-lg px-3 py-1.5 text-sm font-medium text-slate-600 transition-colors hover:bg-slate-50 hover:text-slate-900"
            >
              Beranda
            </Link>
            <Link
              href="/dashboard"
              className="rounded-lg bg-blue-50 px-3 py-1.5 text-sm font-medium text-blue-700"
            >
              Dashboard
            </Link>
            {rightSlot}
          </nav>
        ) : (
          <nav className="flex items-center gap-2 sm:gap-4">
            <Link
              href="/"
              className="rounded-lg px-3 py-1.5 text-sm font-medium text-slate-600 transition-colors hover:bg-slate-50 hover:text-slate-900"
            >
              Beranda
            </Link>
            <Link
              href="/admin"
              className="rounded-lg bg-blue-50 px-3 py-1.5 text-sm font-medium text-blue-700"
            >
              Admin Console
            </Link>
            {rightSlot}
          </nav>
        )}
      </div>
    </header>
  );
}
