'use client';

import { useState, type FormEvent } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowLeft,
  BadgeCheck,
  Clock,
  Lock,
  LogIn,
  Minus,
  Plus,
  QrCode,
  ShieldCheck,
  Star,
  UserPlus,
} from 'lucide-react';
import { ProductCoverArt } from '@/components/ProductCoverCard';
import { RayPointCoin } from '@/components/RayPointBadge';
import {
  computeDiscountPercent,
  formatRupiah,
  type StoreProduct,
} from '@/lib/store-catalog';

export type PublicStoreProduct = Omit<StoreProduct, 'basePriceIdr'>;

interface StoreCheckoutClientProps {
  product: PublicStoreProduct;
  initialCustomer?: {
    name: string;
    email: string;
  } | null;
}

export function StoreCheckoutClient({
  product,
  initialCustomer,
}: StoreCheckoutClientProps) {
  const router = useRouter();
  const [quantity, setQuantity] = useState(1);
  const [buyerName, setBuyerName] = useState(initialCustomer?.name ?? '');
  const [buyerEmail, setBuyerEmail] = useState(initialCustomer?.email ?? '');
  const [buyerContact, setBuyerContact] = useState('');
  const [buyerInput, setBuyerInput] = useState('');
  const [paymentSender, setPaymentSender] = useState('');
  const [paymentNote, setPaymentNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const maxQty = Math.max(1, Math.min(20, product.stock));
  const totalIdr = product.sellPriceIdr * quantity;
  const disc = computeDiscountPercent(product.sellPriceIdr, product.compareAtIdr);

  const handleCheckout = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      const res = await fetch('/api/store/orders', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          productSlug: product.slug,
          quantity,
          buyerName,
          buyerEmail,
          buyerContact,
          buyerInput: buyerInput.trim() || null,
          paymentSender,
          paymentNote: paymentNote.trim() || null,
        }),
      });
      const json = (await res.json()) as {
        order?: { invoice_code: string; buyer_email: string };
        error?: string;
      };
      if (!res.ok || !json.order) {
        setError(json.error ?? 'Gagal membuat pesanan QRIS.');
        return;
      }

      const params = new URLSearchParams({
        code: json.order.invoice_code,
        email: json.order.buyer_email,
        created: '1',
      });
      router.push(`/cek-invoice?${params.toString()}`);
    } catch {
      setError('Gagal menghubungi server. Periksa koneksi internet Anda.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link
          href="/store"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900"
        >
          <ArrowLeft className="h-4 w-4" />
          Kembali ke Marketplace
        </Link>
        <Link
          href="/cek-invoice"
          className="text-xs font-semibold text-blue-600 hover:text-blue-700"
        >
          Sudah bayar? Cek Invoice →
        </Link>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Product Overview Card */}
        <section className="space-y-5 lg:col-span-5">
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs sm:p-5">
            <ProductCoverArt
              slug={product.slug}
              title={product.title}
              iconLabel={product.iconLabel}
              category={product.category}
              theme={product.theme}
              badge={product.badge}
            />

            <div className="mt-4">
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="rounded-md bg-blue-50 px-2.5 py-0.5 font-semibold text-blue-700">
                  {product.category}
                </span>
                <span className="inline-flex items-center gap-1 font-medium text-amber-600">
                  <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                  {product.rating.toFixed(1)} ({product.reviewCount})
                </span>
                <span className="text-slate-500">· {product.soldCount} terjual</span>
              </div>

              <h1 className="mt-2.5 text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
                {product.title}
              </h1>

              <div className="mt-3 flex flex-wrap items-baseline gap-2.5">
                <span className="text-2xl font-bold text-blue-700 sm:text-3xl">
                  {formatRupiah(product.sellPriceIdr)}
                </span>
                {product.compareAtIdr && disc && (
                  <>
                    <span className="text-sm text-slate-400 line-through">
                      {formatRupiah(product.compareAtIdr)}
                    </span>
                    <span className="rounded bg-rose-50 px-1.5 py-0.5 text-xs font-bold text-rose-600">
                      Hemat {disc}%
                    </span>
                  </>
                )}
              </div>

              <div className="mt-2 inline-flex items-center gap-1.5 text-xs text-slate-500">
                <RayPointCoin size="xs" />
                <span>
                  Setara {new Intl.NumberFormat('id-ID').format(product.sellPriceIdr)} RP · Pembayaran QRIS
                </span>
              </div>

              <p className="mt-4 text-sm leading-6 text-slate-600">{product.description}</p>

              <div className="mt-5 grid grid-cols-2 gap-2.5 border-t border-slate-100 pt-4 text-xs">
                <div className="rounded-xl bg-slate-50 p-3">
                  <div className="text-slate-500">Pengiriman</div>
                  <div className="mt-0.5 flex items-center gap-1 font-semibold text-slate-900">
                    <Clock className="h-3.5 w-3.5 text-blue-600" />
                    {product.deliveryEstimate}
                  </div>
                </div>
                <div className="rounded-xl bg-slate-50 p-3">
                  <div className="text-slate-500">Garansi &amp; Stok</div>
                  <div className="mt-0.5 flex items-center gap-1 font-semibold text-emerald-700">
                    <ShieldCheck className="h-3.5 w-3.5" />
                    {product.warrantyDays > 0 ? `${product.warrantyDays} Hari` : 'Sesuai Layanan'} · Stok {product.stock}
                  </div>
                </div>
              </div>

              <div className="mt-4 flex items-center gap-2 rounded-xl border border-slate-100 bg-slate-50/70 px-3.5 py-2.5 text-xs text-slate-700">
                <BadgeCheck className="h-4 w-4 shrink-0 text-blue-600" />
                <span>
                  Dijual langsung oleh <strong>Ray AI Official Store (Ratechs)</strong>
                </span>
              </div>
            </div>
          </div>
        </section>

        {/* QRIS Order & Checkout Form */}
        <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs sm:p-6 lg:col-span-7">
          <div className="flex items-center gap-2 border-b border-slate-200 pb-4">
            <QrCode className="h-5 w-5 text-blue-600" />
            <div>
              <h2 className="text-lg font-bold text-slate-900">
                Checkout &amp; Pembayaran QRIS
              </h2>
              <p className="text-xs text-slate-500">
                {initialCustomer
                  ? 'Isi data penerima, scan QRIS resmi di bawah, lalu kirim konfirmasi untuk membuat invoice.'
                  : 'Masuk ke akun Ray AI Anda untuk membuka kode QRIS pembayaran dan membuat invoice resmi.'}
              </p>
            </div>
          </div>

          {!initialCustomer ? (
            <div className="mt-5 space-y-5">
              <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-5 text-center">
                <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-white text-amber-600 shadow-2xs ring-1 ring-amber-200">
                  <Lock className="h-5 w-5" />
                </span>
                <h3 className="mt-3 text-base font-bold text-slate-900">
                  Login Diperlukan untuk Bayar &amp; Konfirmasi QRIS
                </h3>
                <p className="mx-auto mt-1.5 max-w-md text-xs leading-5 text-slate-600 sm:text-sm">
                  Untuk keamanan transaksi dan pencatatan invoice garansi atas nama akun Anda, silakan login atau daftar akun gratis terlebih dahulu sebelum melihat kode QRIS transfer.
                </p>

                <div className="mt-4 inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs text-slate-700">
                  <span>Harga Produk:</span>
                  <strong className="font-mono text-sm text-blue-700">
                    {formatRupiah(product.sellPriceIdr)}
                  </strong>
                </div>

                <div className="mt-5 flex flex-col justify-center gap-2.5 sm:flex-row">
                  <Link
                    href={`/login?next=${encodeURIComponent(`/store/${product.slug}`)}`}
                    className="inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white shadow-2xs transition-colors hover:bg-blue-700"
                  >
                    <LogIn className="h-4 w-4" />
                    Login untuk Beli
                  </Link>
                  <Link
                    href={`/register?next=${encodeURIComponent(`/store/${product.slug}`)}`}
                    className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-5 py-2.5 text-sm font-semibold text-slate-800 transition-colors hover:bg-slate-50"
                  >
                    <UserPlus className="h-4 w-4" />
                    Daftar Akun Gratis
                  </Link>
                </div>
              </div>
            </div>
          ) : (
            <form onSubmit={handleCheckout} className="mt-5 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50/70 px-3.5 py-2 text-xs text-emerald-900">
                <span>
                  Checkout sebagai: <strong>{initialCustomer.name}</strong> ({initialCustomer.email})
                </span>
                <span className="rounded bg-white px-2 py-0.5 text-[11px] font-semibold text-emerald-700 ring-1 ring-emerald-200">
                  Terverifikasi Login
                </span>
              </div>
            {/* Quantity + Total Bar */}
            <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <div className="text-xs font-medium text-slate-500">Jumlah Pesanan</div>
                <div className="mt-1.5 inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white p-1">
                  <button
                    type="button"
                    onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                    aria-label="Kurangi jumlah"
                    className="rounded-md p-1.5 text-slate-600 hover:bg-slate-100"
                  >
                    <Minus className="h-3.5 w-3.5" />
                  </button>
                  <span className="min-w-8 text-center font-mono text-sm font-bold text-slate-900">
                    {quantity}
                  </span>
                  <button
                    type="button"
                    onClick={() => setQuantity((q) => Math.min(maxQty, q + 1))}
                    aria-label="Tambah jumlah"
                    className="rounded-md p-1.5 text-slate-600 hover:bg-slate-100"
                  >
                    <Plus className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              <div className="sm:text-right">
                <div className="text-xs font-medium text-slate-500">Total Pembayaran QRIS</div>
                <div className="mt-0.5 text-2xl font-bold text-blue-700">
                  {formatRupiah(totalIdr)}
                </div>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-sm font-medium text-slate-700">Nama Pembeli</label>
                <input
                  type="text"
                  required
                  value={buyerName}
                  onChange={(e) => setBuyerName(e.target.value)}
                  placeholder="Nama lengkap Anda"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:ring-2 focus:ring-blue-100 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700">
                  Email Pembeli (untuk akses Invoice)
                </label>
                <input
                  type="email"
                  required
                  value={buyerEmail}
                  onChange={(e) => setBuyerEmail(e.target.value)}
                  placeholder="nama@email.com"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:ring-2 focus:ring-blue-100 focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700">
                Nomor WhatsApp / Telegram Aktif
              </label>
              <input
                type="text"
                required
                value={buyerContact}
                onChange={(e) => setBuyerContact(e.target.value)}
                placeholder="Contoh: 081234567890"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:ring-2 focus:ring-blue-100 focus:outline-none"
              />
            </div>

            {product.requiresCustomerInput && (
              <div>
                <label className="block text-sm font-medium text-slate-700">
                  Detail Pesanan ({product.requiresCustomerInput})
                </label>
                <textarea
                  rows={2}
                  required
                  value={buyerInput}
                  onChange={(e) => setBuyerInput(e.target.value)}
                  placeholder={product.requiresCustomerInput}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:ring-2 focus:ring-blue-100 focus:outline-none"
                />
              </div>
            )}

            {/* QRIS Scan & Payment Proof Box */}
            <div className="grid gap-4 rounded-2xl border border-blue-200 bg-blue-50/40 p-4 sm:grid-cols-12">
              <div className="sm:col-span-5">
                <div className="overflow-hidden rounded-xl border border-slate-200 bg-white p-2.5">
                  <Image
                    src="/images/qris-raystore.jpg"
                    alt="QRIS Resmi Ray AI Store - raystore, Service"
                    width={360}
                    height={480}
                    className="mx-auto h-auto w-full max-w-[220px] rounded-lg object-contain"
                  />
                </div>
              </div>

              <div className="space-y-3 sm:col-span-7">
                <div className="rounded-xl bg-white p-3 text-xs leading-5 text-slate-700 ring-1 ring-slate-200/80">
                  <strong>Cara Bayar QRIS:</strong>
                  <ol className="mt-1 list-decimal space-y-0.5 pl-4">
                    <li>Scan QRIS di samping dengan GoPay, OVO, DANA, ShopeePay, atau m-banking.</li>
                    <li>
                      Transfer persis sebesar <strong className="text-blue-700">{formatRupiah(totalIdr)}</strong>.
                    </li>
                    <li>Isi nama pengirim di bawah lalu klik konfirmasi pesanan.</li>
                  </ol>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Nama Pengirim / Akun E-Wallet QRIS
                  </label>
                  <input
                    type="text"
                    required
                    value={paymentSender}
                    onChange={(e) => setPaymentSender(e.target.value)}
                    placeholder="Contoh: Syifa — GoPay / BCA"
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Catatan Pembayaran (opsional)
                  </label>
                  <input
                    type="text"
                    value={paymentNote}
                    onChange={(e) => setPaymentNote(e.target.value)}
                    placeholder="Jam transfer atau kode referensi"
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none"
                  />
                </div>
              </div>
            </div>

            {error && (
              <div
                role="alert"
                className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700"
              >
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting || product.stock < 1}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-5 py-3 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-blue-700 disabled:opacity-60"
            >
              <QrCode className="h-4 w-4" />
              {submitting
                ? 'Memproses Pesanan...'
                : product.stock < 1
                  ? 'Stok Sedang Habis'
                  : `Konfirmasi Pembayaran QRIS (${formatRupiah(totalIdr)})`}
            </button>
            </form>
          )}
        </section>
      </div>
    </div>
  );
}
