'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Menu, X } from 'lucide-react';
import { RayAiLogo } from '@/components/RayAiLogo';
import { AnnouncementBell } from '@/components/AnnouncementModal';

interface NavbarProps {
  active?: 'docs' | 'customer' | 'admin' | 'auth';
  rightSlot?: React.ReactNode;
}

export function Navbar({ active = 'docs', rightSlot }: NavbarProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-2 px-4 sm:gap-4 sm:px-6">
        <Link href="/" className="flex min-w-0 shrink-0 items-center">
          <RayAiLogo size="sm" />
        </Link>

        {active === 'docs' || active === 'auth' ? (
          <nav className="flex items-center gap-1.5 sm:gap-2.5">
            <Link
              href="/#models"
              className="hidden rounded-lg px-2.5 py-1.5 text-sm font-medium text-slate-600 transition-colors hover:bg-slate-50 hover:text-slate-900 md:inline-block"
            >
              Model &amp; Harga
            </Link>
            <Link
              href="/store"
              className="hidden rounded-lg px-2.5 py-1.5 text-sm font-medium text-slate-600 transition-colors hover:bg-slate-50 hover:text-slate-900 md:inline-block"
            >
              Marketplace
            </Link>
            <Link
              href="/cek-invoice"
              className="hidden rounded-lg px-2.5 py-1.5 text-sm font-medium text-slate-600 transition-colors hover:bg-slate-50 hover:text-slate-900 lg:inline-block"
            >
              Cek Invoice
            </Link>
            <Link
              href="/cek-saldo"
              className="hidden rounded-lg px-2.5 py-1.5 text-sm font-medium text-slate-600 transition-colors hover:bg-slate-50 hover:text-slate-900 lg:inline-block"
            >
              Cek Kuota
            </Link>
            <Link
              href="/status"
              className="hidden rounded-lg px-2.5 py-1.5 text-sm font-medium text-slate-600 transition-colors hover:bg-slate-50 hover:text-slate-900 xl:inline-block"
            >
              Status
            </Link>
            <Link
              href="/register"
              className="hidden rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 sm:inline-block"
            >
              Daftar
            </Link>
            <Link
              href="/login"
              className="rounded-lg bg-blue-600 px-3 py-1.5 text-sm font-semibold text-white shadow-2xs transition-colors hover:bg-blue-700 sm:px-3.5"
            >
              Login
            </Link>
            <AnnouncementBell autoOpen={active === 'docs'} />
            <button
              type="button"
              onClick={() => setMobileOpen((prev) => !prev)}
              aria-label={mobileOpen ? 'Tutup menu navigasi' : 'Buka menu navigasi'}
              aria-expanded={mobileOpen}
              className="inline-flex items-center justify-center rounded-lg border border-slate-200 bg-white p-2 text-slate-700 transition-colors hover:bg-slate-50 md:hidden"
            >
              {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </button>
          </nav>
        ) : active === 'customer' ? (
          <nav className="flex items-center gap-1.5 sm:gap-3">
            <Link
              href="/"
              className="hidden rounded-lg px-3 py-1.5 text-sm font-medium text-slate-600 transition-colors hover:bg-slate-50 hover:text-slate-900 sm:inline-block"
            >
              Beranda
            </Link>
            <Link
              href="/dashboard"
              className="hidden rounded-lg bg-blue-50 px-3 py-1.5 text-sm font-medium text-blue-700 sm:inline-block"
            >
              Dashboard
            </Link>
            <AnnouncementBell autoOpen />
            {rightSlot}
            <button
              type="button"
              onClick={() => setMobileOpen((prev) => !prev)}
              aria-label={mobileOpen ? 'Tutup menu' : 'Buka menu'}
              aria-expanded={mobileOpen}
              className="inline-flex items-center justify-center rounded-lg border border-slate-200 bg-white p-1.5 text-slate-700 transition-colors hover:bg-slate-50 sm:hidden"
            >
              {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </button>
          </nav>
        ) : (
          <nav className="flex items-center gap-1.5 sm:gap-3">
            <Link
              href="/"
              className="hidden rounded-lg px-3 py-1.5 text-sm font-medium text-slate-600 transition-colors hover:bg-slate-50 hover:text-slate-900 sm:inline-block"
            >
              Beranda
            </Link>
            <Link
              href="/admin"
              className="rounded-lg bg-blue-50 px-2.5 py-1.5 text-xs font-medium text-blue-700 sm:px-3 sm:text-sm"
            >
              Admin
            </Link>
            {rightSlot}
            <button
              type="button"
              onClick={() => setMobileOpen((prev) => !prev)}
              aria-label={mobileOpen ? 'Tutup menu' : 'Buka menu'}
              aria-expanded={mobileOpen}
              className="inline-flex items-center justify-center rounded-lg border border-slate-200 bg-white p-1.5 text-slate-700 transition-colors hover:bg-slate-50 sm:hidden"
            >
              {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </button>
          </nav>
        )}
      </div>

      {mobileOpen && (
        <div className="border-t border-slate-200 bg-white px-4 py-3 md:hidden">
          {active === 'docs' || active === 'auth' ? (
            <div className="flex flex-col gap-1">
              <Link
                href="/store"
                onClick={() => setMobileOpen(false)}
                className="rounded-lg bg-blue-50 px-3 py-2 text-sm font-semibold text-blue-700"
              >
                Marketplace Produk Digital
              </Link>
              <Link
                href="/#models"
                onClick={() => setMobileOpen(false)}
                className="rounded-lg px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                Model &amp; Harga API
              </Link>
              <Link
                href="/cek-invoice"
                onClick={() => setMobileOpen(false)}
                className="rounded-lg px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                Cek Invoice Order
              </Link>
              <Link
                href="/klaim-garansi"
                onClick={() => setMobileOpen(false)}
                className="rounded-lg px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                Klaim Garansi
              </Link>
              <Link
                href="/#integrasi"
                onClick={() => setMobileOpen(false)}
                className="rounded-lg px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                Panduan Integrasi
              </Link>
              <Link
                href="/cek-saldo"
                onClick={() => setMobileOpen(false)}
                className="rounded-lg px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                Cek Kuota Key
              </Link>
              <Link
                href="/status"
                onClick={() => setMobileOpen(false)}
                className="rounded-lg px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                Status Layanan
              </Link>
              <Link
                href="/privacy-policy"
                onClick={() => setMobileOpen(false)}
                className="rounded-lg px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                Privacy Policy
              </Link>
              <div className="mt-2 grid grid-cols-2 gap-2 border-t border-slate-100 pt-3">
                <Link
                  href="/register"
                  onClick={() => setMobileOpen(false)}
                  className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-center text-sm font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Daftar Akun
                </Link>
                <Link
                  href="/login"
                  onClick={() => setMobileOpen(false)}
                  className="rounded-lg bg-blue-600 px-3 py-2 text-center text-sm font-semibold text-white hover:bg-blue-700"
                >
                  Login
                </Link>
              </div>
            </div>
          ) : (
            <div className="flex flex-col gap-1">
              <Link
                href={active === 'admin' ? '/admin' : '/dashboard'}
                onClick={() => setMobileOpen(false)}
                className="rounded-lg bg-blue-50 px-3 py-2 text-sm font-semibold text-blue-700"
              >
                {active === 'admin' ? 'Admin Console' : 'Dashboard Akun'}
              </Link>
              <Link
                href="/"
                onClick={() => setMobileOpen(false)}
                className="rounded-lg px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                Beranda
              </Link>
              <Link
                href="/#models"
                onClick={() => setMobileOpen(false)}
                className="rounded-lg px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                Katalog Model &amp; Harga
              </Link>
              <Link
                href="/store"
                onClick={() => setMobileOpen(false)}
                className="rounded-lg px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                Marketplace Produk Digital
              </Link>
              <Link
                href="/cek-invoice"
                onClick={() => setMobileOpen(false)}
                className="rounded-lg px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                Cek Invoice Order
              </Link>
              <Link
                href="/status"
                onClick={() => setMobileOpen(false)}
                className="rounded-lg px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                Status Layanan
              </Link>
            </div>
          )}
        </div>
      )}
    </header>
  );
}
