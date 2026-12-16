'use client';

import { Suspense, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { CheckCircle2, ShieldAlert } from 'lucide-react';
import { Navbar } from '@/components/Navbar';
import type { StoreOrderRow } from '@/lib/supabase';

function KlaimGaransiInner() {
  const searchParams = useSearchParams();
  const [invoiceCode, setInvoiceCode] = useState(searchParams.get('code') ?? '');
  const [email, setEmail] = useState(searchParams.get('email') ?? '');
  const [claimNote, setClaimNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submittedOrder, setSubmittedOrder] = useState<StoreOrderRow | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      const res = await fetch('/api/store/warranty', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          invoiceCode,
          email,
          claimNote,
        }),
      });
      const json = (await res.json()) as { order?: StoreOrderRow; error?: string };
      if (!res.ok || !json.order) {
        setError(json.error ?? 'Gagal mengirim klaim garansi.');
        return;
      }
      setSubmittedOrder(json.order);
    } catch {
      setError('Gagal menghubungi server.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="mx-auto max-w-2xl space-y-6 px-4 py-8 sm:px-6 sm:py-12">
      <div>
        <div className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-800">
          <ShieldAlert className="h-3.5 w-3.5" />
          Pusat Bantuan Garansi Ray AI Store
        </div>
        <h1 className="mt-3 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
          Klaim Garansi Produk Digital
        </h1>
        <p className="mt-1.5 text-sm text-slate-600">
          Mengalami kendala login, akun keluar, atau error pada masa garansi aktif? Ajukan penggantian langsung dengan kode invoice Anda.
        </p>
      </div>

      {submittedOrder ? (
        <div className="space-y-4 rounded-2xl border border-emerald-200 bg-white p-6 shadow-2xs">
          <div className="flex items-center gap-2 text-emerald-700">
            <CheckCircle2 className="h-5 w-5" />
            <h2 className="text-lg font-bold">Klaim Garansi Diterima</h2>
          </div>
          <p className="text-sm text-slate-600">
            Pengajuan untuk invoice <code className="font-mono font-bold">{submittedOrder.invoice_code}</code> ({submittedOrder.product_title}) telah masuk ke antrean admin penjual. Pantau status pembaruannya secara berkala di halaman Cek Invoice.
          </p>
          <div className="flex flex-wrap gap-3">
            <Link
              href={`/cek-invoice?code=${encodeURIComponent(submittedOrder.invoice_code)}&email=${encodeURIComponent(submittedOrder.buyer_email)}`}
              className="rounded-xl bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700"
            >
              Lihat Status di Cek Invoice
            </Link>
            <Link
              href="/store"
              className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              Kembali ke Marketplace
            </Link>
          </div>
        </div>
      ) : (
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
                value={invoiceCode}
                onChange={(e) => setInvoiceCode(e.target.value)}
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

          <div>
            <label className="block text-sm font-medium text-slate-700">
              Jelaskan Kendala Garansi
            </label>
            <textarea
              rows={4}
              required
              minLength={10}
              value={claimNote}
              onChange={(e) => setClaimNote(e.target.value)}
              placeholder="Contoh: Akun ChatGPT Plus tiba-tiba kembali ke free atau minta verifikasi kode baru."
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none"
            />
          </div>

          {error && (
            <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60 sm:w-auto"
          >
            {submitting ? 'Mengirim Pengajuan...' : 'Kirim Klaim Garansi'}
          </button>
        </form>
      )}
    </main>
  );
}

export default function KlaimGaransiPage() {
  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <Navbar active="docs" />
      <Suspense fallback={<div className="p-8 text-center text-sm text-slate-500">Memuat...</div>}>
        <KlaimGaransiInner />
      </Suspense>
    </div>
  );
}
