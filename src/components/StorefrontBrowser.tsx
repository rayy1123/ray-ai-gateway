'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  BadgeCheck,
  Clock,
  Flame,
  QrCode,
  Search,
  ShieldCheck,
  Sparkles,
  Star,
  Store,
  Zap,
} from 'lucide-react';
import { ProductCoverArt } from '@/components/ProductCoverCard';
import {
  STORE_CATEGORIES,
  computeDiscountPercent,
  formatRupiah,
  type StoreCategory,
  type StoreProduct,
} from '@/lib/store-catalog';

export type PublicStoreProduct = Omit<StoreProduct, 'basePriceIdr'>;

interface StorefrontBrowserProps {
  initialProducts: PublicStoreProduct[];
}

type SortKey = 'popular' | 'cheapest' | 'expensive' | 'flash';

export function StorefrontBrowser({ initialProducts }: StorefrontBrowserProps) {
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState<'All' | StoreCategory>('All');
  const [sortBy, setSortBy] = useState<SortKey>('popular');

  const flashSaleProducts = useMemo(
    () => initialProducts.filter((p) => p.isFlashSale).slice(0, 5),
    [initialProducts]
  );

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = initialProducts.filter((p) => {
      if (category !== 'All' && p.category !== category) return false;
      if (!q) return true;
      return (
        p.title.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q)
      );
    });

    if (sortBy === 'cheapest') {
      return [...list].sort((a, b) => a.sellPriceIdr - b.sellPriceIdr);
    }
    if (sortBy === 'expensive') {
      return [...list].sort((a, b) => b.sellPriceIdr - a.sellPriceIdr);
    }
    if (sortBy === 'flash') {
      return [...list].sort((a, b) => Number(b.isFlashSale) - Number(a.isFlashSale));
    }
    return [...list].sort((a, b) => b.soldCount - a.soldCount);
  }, [initialProducts, search, category, sortBy]);

  return (
    <div className="space-y-8">
      {/* Sub-header & Search Bar */}
      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs sm:p-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-slate-600 sm:text-sm">
            <Link
              href="/"
              className="rounded-lg bg-slate-100 px-3 py-1.5 text-slate-700 hover:bg-slate-200"
            >
              AI API Gateway
            </Link>
            <Link
              href="/store"
              className="rounded-lg bg-blue-600 px-3 py-1.5 font-semibold text-white"
            >
              Marketplace Produk Digital
            </Link>
            <Link
              href="/cek-invoice"
              className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-slate-700 hover:bg-slate-50"
            >
              Cek Invoice
            </Link>
            <Link
              href="/klaim-garansi"
              className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-slate-700 hover:bg-slate-50"
            >
              Klaim Garansi
            </Link>
          </div>

          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <div className="relative w-full sm:w-72">
              <Search className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-slate-400" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari ChatGPT, Gemini, CapCut, Canva, VPS..."
                className="w-full rounded-xl border border-slate-300 bg-slate-50 py-2 pr-3 pl-9 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:ring-2 focus:ring-blue-100 focus:outline-none"
              />
            </div>

            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortKey)}
              aria-label="Urutkan produk"
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 focus:border-blue-500 focus:outline-none sm:text-sm"
            >
              <option value="popular">Terlaris</option>
              <option value="cheapest">Termurah</option>
              <option value="expensive">Termahal</option>
              <option value="flash">Flash Sale Dulu</option>
            </select>
          </div>
        </div>

        {/* Category Filter Chips */}
        <div className="mt-4 flex flex-nowrap gap-1.5 overflow-x-auto pb-1 sm:flex-wrap sm:overflow-visible sm:pb-0">
          <button
            type="button"
            onClick={() => setCategory('All')}
            className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${
              category === 'All'
                ? 'bg-slate-900 text-white'
                : 'border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
            }`}
          >
            Semua ({initialProducts.length})
          </button>
          {STORE_CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                category === cat
                  ? 'bg-blue-600 text-white'
                  : 'border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </section>

      {/* Flash Sale Showcase (Only shown when filter All & no search) */}
      {category === 'All' && !search.trim() && flashSaleProducts.length > 0 && (
        <section className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Flame className="h-5 w-5 text-rose-500" />
              <h2 className="text-lg font-bold tracking-tight text-slate-900 sm:text-xl">
                Flash sale
              </h2>
              <span className="rounded-full bg-rose-50 px-2.5 py-0.5 text-xs font-semibold text-rose-600">
                Promo QRIS Hari Ini
              </span>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
            {flashSaleProducts.map((p) => {
              const disc = computeDiscountPercent(p.sellPriceIdr, p.compareAtIdr);
              return (
                <Link
                  key={p.id}
                  href={`/store/${p.slug}`}
                  className="group flex flex-col rounded-2xl border border-slate-200 bg-white p-2.5 transition-all hover:border-blue-300 hover:shadow-sm sm:p-3"
                >
                  <ProductCoverArt
                    slug={p.slug}
                    title={p.title}
                    iconLabel={p.iconLabel}
                    category={p.category}
                    theme={p.theme}
                    badge={p.badge}
                    compact
                  />
                  <div className="mt-2.5 flex-1">
                    <h3 className="line-clamp-2 text-xs font-semibold text-slate-900 group-hover:text-blue-600 sm:text-sm">
                      {p.title}
                    </h3>
                    <div className="mt-1.5 flex items-baseline gap-1.5">
                      <span className="text-sm font-bold text-slate-900 sm:text-base">
                        {formatRupiah(p.sellPriceIdr)}
                      </span>
                    </div>
                    {p.compareAtIdr && disc && (
                      <div className="mt-0.5 flex items-center gap-1.5 text-[11px]">
                        <span className="text-slate-400 line-through">
                          {formatRupiah(p.compareAtIdr)}
                        </span>
                        <span className="font-bold text-rose-600">-{disc}%</span>
                      </div>
                    )}
                  </div>
                  <div className="mt-2 flex items-center justify-between border-t border-slate-100 pt-2 text-[11px] text-slate-500">
                    <span>{p.soldCount} terjual</span>
                    <span className="inline-flex items-center gap-0.5 font-medium text-emerald-700">
                      <Zap className="h-3 w-3" />
                      {p.deliveryType === 'instant' ? 'Instan' : 'Proses'}
                    </span>
                  </div>
                </Link>
              );
            })}
          </div>
        </section>
      )}

      {/* Official Seller Strip (Ratechs / Ray AI Store) */}
      <section className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 sm:grid-cols-3 sm:p-5">
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
            <Store className="h-5 w-5" />
          </span>
          <div>
            <div className="flex items-center gap-1.5 text-sm font-bold text-slate-900">
              Ray AI Official Store
              <BadgeCheck className="h-4 w-4 text-blue-600" />
            </div>
            <p className="text-xs text-slate-500">Dikelola langsung oleh admin Ratechs</p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
            <QrCode className="h-5 w-5" />
          </span>
          <div>
            <div className="text-sm font-semibold text-slate-900">Pembayaran QRIS Instan</div>
            <p className="text-xs text-slate-500">Scan QRIS dari e-wallet &amp; m-banking mana saja</p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
            <ShieldCheck className="h-5 w-5" />
          </span>
          <div>
            <div className="text-sm font-semibold text-slate-900">Invoice &amp; Klaim Garansi</div>
            <p className="text-xs text-slate-500">Pantau pengiriman produk lewat /cek-invoice</p>
          </div>
        </div>
      </section>

      {/* Main Catalog Grid */}
      <section className="space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="flex items-center gap-2 text-lg font-bold text-slate-900 sm:text-xl">
              <Sparkles className="h-5 w-5 text-blue-600" />
              {category === 'All' ? 'Semua Produk Digital' : category}
            </h2>
            <p className="text-xs text-slate-500">
              Menampilkan {filteredProducts.length} produk siap order via QRIS
            </p>
          </div>
        </div>

        {filteredProducts.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 bg-white px-4 py-12 text-center text-sm text-slate-500">
            Tidak ada produk yang cocok dengan pencarian Anda.
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
            {filteredProducts.map((p) => {
              const disc = computeDiscountPercent(p.sellPriceIdr, p.compareAtIdr);
              return (
                <Link
                  key={p.id}
                  href={`/store/${p.slug}`}
                  className="group flex flex-col rounded-2xl border border-slate-200 bg-white p-2.5 transition-all hover:border-blue-300 hover:shadow-sm sm:p-3.5"
                >
                  <ProductCoverArt
                    slug={p.slug}
                    title={p.title}
                    iconLabel={p.iconLabel}
                    category={p.category}
                    theme={p.theme}
                    badge={p.badge}
                    compact
                  />

                  <div className="mt-2.5 flex-1">
                    <div className="line-clamp-2 min-h-[34px] text-xs font-semibold text-slate-900 group-hover:text-blue-600 sm:min-h-[40px] sm:text-sm">
                      {p.title}
                    </div>

                    <div className="mt-1.5 flex items-baseline gap-1.5">
                      <span className="text-sm font-bold text-blue-700 sm:text-base">
                        {formatRupiah(p.sellPriceIdr)}
                      </span>
                    </div>

                    {p.compareAtIdr && disc && (
                      <div className="mt-0.5 flex items-center gap-1.5 text-[11px]">
                        <span className="text-slate-400 line-through">
                          {formatRupiah(p.compareAtIdr)}
                        </span>
                        <span className="rounded bg-rose-50 px-1 py-0.5 text-[10px] font-bold text-rose-600">
                          -{disc}%
                        </span>
                      </div>
                    )}
                  </div>

                  <div className="mt-2.5 space-y-1 border-t border-slate-100 pt-2 text-[11px] text-slate-500">
                    <div className="flex items-center justify-between gap-1">
                      <span className="inline-flex items-center gap-0.5 font-medium text-amber-600">
                        <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
                        {p.rating.toFixed(1)}
                      </span>
                      <span>{p.soldCount} terjual</span>
                    </div>
                    <div className="flex items-center justify-between gap-1">
                      <span className="inline-flex items-center gap-1 truncate text-slate-600">
                        <Clock className="h-3 w-3 shrink-0 text-slate-400" />
                        {p.deliveryEstimate}
                      </span>
                      {p.warrantyDays > 0 && (
                        <span className="shrink-0 rounded bg-emerald-50 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700">
                          {p.warrantyDays}H
                        </span>
                      )}
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
