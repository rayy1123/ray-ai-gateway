'use client';

import { Suspense, useCallback, useEffect, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import {
  Check,
  CheckCircle2,
  Clock,
  Copy,
  PackageCheck,
  ReceiptText,
  Search,
  ShieldAlert,
  XCircle,
} from 'lucide-react';
import { Navbar } from '@/components/Navbar';
import { formatRupiah } from '@/lib/store-catalog';
import type { StoreOrderRow, StoreOrderStatus } from '@/lib/supabase';

const STATUS_META: Record<
  StoreOrderStatus,
  { label: string; className: string; desc: string }
> = {
  awaiting_verification: {
    label: 'Menunggu Verifikasi QRIS',
    className: 'border-amber-200 bg-amber-50 text-amber-800',
    desc: 'Konfirmasi pembayaran QRIS Anda sedang dicek oleh admin penjual Ray AI Store.',
  },
  processing: {
    label: 'Sedang Diproses Penjual',
    className: 'border-blue-200 bg-blue-50 text-blue-700',
    desc: 'Pembayaran terverifikasi. Pesanan sedang disiapkan dan akan segera dikirim.',
  },
  delivered: {
    label: 'Produk Dikirim / Selesai',
    className: 'border-emerald-200 bg-emerald-50 text-emerald-700',
    desc: 'Pesanan selesai dikirim. Lihat detail akun atau akses produk Anda di bawah ini.',
  },
  rejected: {
    label: 'Ditolak / Belum Masuk',
    className: 'border-red-200 bg-red-50 text-red-700',
    desc: 'Pembayaran QRIS belum ditemukan atau pesanan dibatalkan. Cek catatan admin di bawah.',
  },
  warranty_requested: {
    label: 'Klaim Garansi Diproses',
    className: 'border-amber-200 bg-amber-50 text-amber-800',
    desc: 'Pengajuan klaim garansi Anda sedang ditinjau oleh admin Ray AI Store.',
  },
  warranty_resolved: {
    label: 'Garansi Selesai Diganti',
    className: 'border-emerald-200 bg-emerald-50 text-emerald-700',
    desc: 'Penggantian garansi telah dikirim. Lihat pembaruan detail produk di bawah.',
  },
};

function CekInvoiceInner() {
  const searchParams = useSearchParams();
  const initialCode = searchParams.get('code') ?? '';
  const initialEmail = searchParams.get('email') ?? '';
  const justCreated = searchParams.get('created') === '1';

  const [code, setCode] = useState(initialCode);
  const [email, setEmail] = useState(initialEmail);
  const [order, setOrder] = useState<StoreOrderRow | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copiedPayload, setCopiedPayload] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);

  const lookupOrder = useCallback(async (targetCode: string, targetEmail: string) => {
    const cleanCode = targetCode.trim().toUpperCase();
    const cleanEmail = targetEmail.trim().toLowerCase();
    if (!cleanCode || !cleanEmail) return;

    setLoading(true);
    setError(null);
    try {
      const qs = new URLSearchParams({ code: cleanCode, email: cleanEmail });
      const res = await fetch(`/api/store/orders?${qs.toString()}`, { cache: 'no-store' });
      const json = (await res.json()) as { order?: StoreOrderRow; error?: string };
      if (!res.ok || !json.order) {
        setOrder(null);
        setError(json.error ?? 'Invoice tidak ditemukan.');
        return;
      }
      setOrder(json.order);
    } catch {
      setError('Gagal menghubungi server.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (initialCode && initialEmail) {
      void lookupOrder(initialCode, initialEmail);
    }
  }, [initialCode, initialEmail, lookupOrder]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    await lookupOrder(code, email);
  };

  const handleCopyText = async (text: string, which: 'code' | 'payload') => {
    try {
      await navigator.clipboard.writeText(text);
      if (which === 'code') {
        setCopiedCode(true);
        setTimeout(() => setCopiedCode(false), 1500);
      } else {
        setCopiedPayload(true);
        setTimeout(() => setCopiedPayload(false), 1500);
      }
    } catch {
      // Ignore clipboard failure
    }
  };

  const meta = order ? STATUS_META[order.status] : null;

  return (
    <main className="mx-auto max-w-3xl space-y-6 px-4 py-8 sm:px-6 sm:py-12">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
          Cek Invoice &amp; Status Pengiriman
        </h1>
        <p className="mt-1.5 text-sm text-slate-600">
          Masukkan kode invoice (<code className="font-mono text-slate-800">RAY-INV-...</code>) dan email pembeli untuk melihat status verifikasi QRIS dan mengambil detail akun/produk Anda.
        </p>
      </div>

      {justCreated && (
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-xs leading-5 text-emerald-900 sm:text-sm">
          <strong>Pesanan berhasil dibuat!</strong> Simpan kode invoice Anda di bawah. Setelah admin memverifikasi pembayaran QRIS, detail akun / produk akan langsung muncul di halaman ini.
        </div>
      )}

      <form
        onSubmit={handleSubmit}
        className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs sm:p-6"
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-sm font-medium text-slate-700">Kode Invoice</label>
            <input
              type="text"
              required
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder="RAY-INV-20261216-XXXXXX"
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm uppercase text-slate-900 focus:border-blue-500 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700">Email Pembeli</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="nama@email.com"
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none"
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={loading}
          className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60 sm:w-auto"
        >
          <Search className="h-4 w-4" />
          {loading ? 'Mencari Invoice...' : 'Periksa Invoice'}
        </button>

        {error && (
          <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700">
            {error}
          </div>
        )}
      </form>

      {order && meta && (
        <section className="space-y-5 rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs sm:p-6">
          <div className="flex flex-col gap-3 border-b border-slate-100 pb-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <div className="flex items-center gap-2">
                <ReceiptText className="h-4 w-4 text-blue-600" />
                <code className="font-mono text-base font-bold text-slate-900">
                  {order.invoice_code}
                </code>
                <button
                  type="button"
                  onClick={() => handleCopyText(order.invoice_code, 'code')}
                  className="inline-flex items-center gap-1 rounded border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-medium text-slate-600 hover:bg-slate-100"
                >
                  {copiedCode ? (
                    <>
                      <Check className="h-3 w-3 text-emerald-600" />
                      Tersalin
                    </>
                  ) : (
                    <>
                      <Copy className="h-3 w-3" />
                      Salin
                    </>
                  )}
                </button>
              </div>
              <p className="mt-1 text-xs text-slate-500">
                Dibuat pada {new Date(order.created_at).toLocaleString('id-ID')}
              </p>
            </div>

            <span
              className={`inline-flex items-center gap-1.5 self-start rounded-full border px-3 py-1 text-xs font-semibold sm:self-auto ${meta.className}`}
            >
              {order.status === 'delivered' || order.status === 'warranty_resolved' ? (
                <CheckCircle2 className="h-3.5 w-3.5" />
              ) : order.status === 'rejected' ? (
                <XCircle className="h-3.5 w-3.5" />
              ) : (
                <Clock className="h-3.5 w-3.5" />
              )}
              {meta.label}
            </span>
          </div>

          <p className="rounded-xl bg-slate-50 px-4 py-3 text-xs leading-5 text-slate-700">
            {meta.desc}
          </p>

          <div className="grid gap-3 text-sm sm:grid-cols-2">
            <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-3.5">
              <div className="text-xs text-slate-500">Produk &amp; Jumlah</div>
              <div className="mt-0.5 font-semibold text-slate-900">
                {order.product_title} ({order.quantity}×)
              </div>
              {order.buyer_input && (
                <div className="mt-1 text-xs text-slate-600">Input: {order.buyer_input}</div>
              )}
            </div>
            <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-3.5">
              <div className="text-xs text-slate-500">Total QRIS &amp; Pengirim</div>
              <div className="mt-0.5 font-mono font-bold text-blue-700">
                {formatRupiah(order.total_price_idr)}
              </div>
              <div className="mt-0.5 text-xs text-slate-600">
                Pengirim: {order.payment_sender ?? '-'}
              </div>
            </div>
          </div>

          {order.delivery_payload && (
            <div className="rounded-2xl border border-emerald-200 bg-emerald-50/60 p-4">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-sm font-bold text-emerald-900">
                  <PackageCheck className="h-4 w-4 text-emerald-600" />
                  Detail Produk / Akun Anda
                </div>
                <button
                  type="button"
                  onClick={() => handleCopyText(order.delivery_payload ?? '', 'payload')}
                  className="inline-flex items-center gap-1 rounded-lg border border-emerald-300 bg-white px-3 py-1 text-xs font-semibold text-emerald-800 hover:bg-emerald-50"
                >
                  {copiedPayload ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-emerald-600" />
                      Tersalin
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" />
                      Salin Detail
                    </>
                  )}
                </button>
              </div>
              <pre className="mt-3 overflow-x-auto whitespace-pre-wrap rounded-xl border border-emerald-200 bg-white p-3.5 font-mono text-xs leading-6 text-slate-900">
                {order.delivery_payload}
              </pre>
            </div>
          )}

          {order.admin_note && (
            <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-xs text-slate-700">
              <strong>Catatan Penjual:</strong> {order.admin_note}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4 text-xs">
            <Link href="/store" className="font-semibold text-blue-600 hover:text-blue-700">
              ← Belanja Produk Lainnya
            </Link>
            {(order.status === 'delivered' || order.status === 'warranty_resolved') && (
              <Link
                href={`/klaim-garansi?code=${encodeURIComponent(order.invoice_code)}&email=${encodeURIComponent(order.buyer_email)}`}
                className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 px-3 py-1.5 font-semibold text-amber-800 hover:bg-amber-100"
              >
                <ShieldAlert className="h-3.5 w-3.5" />
                Ajukan Klaim Garansi
              </Link>
            )}
          </div>
        </section>
      )}
    </main>
  );
}

export default function CekInvoicePage() {
  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <Navbar active="docs" />
      <Suspense fallback={<div className="p-8 text-center text-sm text-slate-500">Memuat...</div>}>
        <CekInvoiceInner />
      </Suspense>
    </div>
  );
}
