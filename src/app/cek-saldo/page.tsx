'use client';

import { useState, type FormEvent } from 'react';
import { KeyRound, Search } from 'lucide-react';
import { Navbar } from '@/components/Navbar';
import { formatCompactNumber, type DerivedKeyStatus } from '@/lib/key-status';

interface BalanceResult {
  name: string;
  keyPrefix: string;
  status: DerivedKeyStatus;
  usedRequests: number;
  maxRequests: number | null;
  remainingRequests: number | null;
  usedTotalTokens: number;
  maxTokens: number | null;
  remainingTokens: number | null;
  expiresAt: string | null;
  lastUsedAt: string | null;
}

const STATUS_LABELS: Record<DerivedKeyStatus, { label: string; className: string }> = {
  active: { label: 'Aktif', className: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  disabled: { label: 'Nonaktif', className: 'bg-slate-100 text-slate-700 border-slate-200' },
  expired: { label: 'Kedaluwarsa', className: 'bg-amber-50 text-amber-800 border-amber-200' },
  quota_exceeded: { label: 'Kuota Habis', className: 'bg-red-50 text-red-700 border-red-200' },
};

export default function CheckBalancePage() {
  const [apiKey, setApiKey] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<BalanceResult | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setResult(null);
    setLoading(true);
    try {
      const res = await fetch('/api/public/check-balance', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ apiKey }),
      });
      const json = (await res.json()) as BalanceResult & { error?: string };
      if (!res.ok) {
        setError(json.error ?? 'API key tidak ditemukan.');
        return;
      }
      setResult(json);
    } catch {
      setError('Gagal menghubungi server.');
    } finally {
      setLoading(false);
    }
  };

  const badge = result ? STATUS_LABELS[result.status] : null;

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <Navbar active="docs" />

      <main className="mx-auto max-w-3xl space-y-8 px-4 py-12 sm:px-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            Cek Kuota &amp; Masa Aktif Key
          </h1>
          <p className="mt-2 text-sm text-slate-600">
            Tempel API key <code className="font-mono text-slate-800">ray-...</code> Anda untuk memeriksa sisa kuota request, pemakaian token, dan tanggal kedaluwarsa tanpa perlu login.
          </p>
        </div>

        <form
          onSubmit={handleSubmit}
          className="rounded-2xl border border-slate-200 bg-white p-6 shadow-2xs"
        >
          <label htmlFor="check-key-input" className="block text-sm font-medium text-slate-700">
            API Key Ray AI
          </label>
          <div className="mt-2 flex flex-col gap-3 sm:flex-row">
            <div className="relative flex-1">
              <KeyRound className="pointer-events-none absolute top-3 left-3 h-4 w-4 text-slate-400" />
              <input
                id="check-key-input"
                type="password"
                required
                value={apiKey}
                onChange={(e) => setApiKey(e.target.value)}
                placeholder="ray-..."
                className="w-full rounded-lg border border-slate-300 bg-white py-2.5 pr-3 pl-9 font-mono text-sm text-slate-900 focus:border-blue-500 focus:ring-2 focus:ring-blue-100 focus:outline-none"
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
            >
              <Search className="h-4 w-4" />
              {loading ? 'Memeriksa...' : 'Cek Kuota'}
            </button>
          </div>

          {error && (
            <div className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700">
              {error}
            </div>
          )}
        </form>

        {result && badge && (
          <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-2xs">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-4">
              <div>
                <h2 className="text-lg font-semibold text-slate-900">{result.name}</h2>
                <p className="font-mono text-xs text-slate-500">{result.keyPrefix}</p>
              </div>
              <span className={`rounded-md border px-2.5 py-1 text-xs font-semibold ${badge.className}`}>
                {badge.label}
              </span>
            </div>

            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                <div className="text-xs font-medium text-slate-500">Pemakaian Request</div>
                <div className="mt-1 font-mono text-lg font-bold text-slate-900">
                  {formatCompactNumber(result.usedRequests)} /{' '}
                  {result.maxRequests === null ? '∞' : formatCompactNumber(result.maxRequests)}
                </div>
                <div className="mt-1 text-xs text-slate-500">
                  Sisa:{' '}
                  {result.remainingRequests === null
                    ? 'Tidak terbatas'
                    : formatCompactNumber(result.remainingRequests)}
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                <div className="text-xs font-medium text-slate-500">Pemakaian Token</div>
                <div className="mt-1 font-mono text-lg font-bold text-slate-900">
                  {formatCompactNumber(result.usedTotalTokens)} /{' '}
                  {result.maxTokens === null ? '∞' : formatCompactNumber(result.maxTokens)}
                </div>
                <div className="mt-1 text-xs text-slate-500">
                  Sisa:{' '}
                  {result.remainingTokens === null
                    ? 'Tidak terbatas'
                    : formatCompactNumber(result.remainingTokens)}
                </div>
              </div>
            </div>

            <div className="mt-4 flex flex-wrap justify-between gap-2 text-xs text-slate-500">
              <span>
                Masa aktif:{' '}
                <strong className="text-slate-800">
                  {result.expiresAt
                    ? new Date(result.expiresAt).toLocaleString('id-ID')
                    : 'Selamanya'}
                </strong>
              </span>
              <span>
                Terakhir dipakai:{' '}
                <strong className="text-slate-800">
                  {result.lastUsedAt
                    ? new Date(result.lastUsedAt).toLocaleString('id-ID')
                    : 'Belum pernah'}
                </strong>
              </span>
            </div>
          </section>
        )}

        <section className="rounded-2xl border border-slate-200 bg-white p-6">
          <h2 className="text-sm font-semibold text-slate-900">
            Cek Kuota Otomatis dari Aplikasi / Terminal
          </h2>
          <p className="mt-1 text-xs text-slate-600">
            Anda juga bisa memanggil endpoint <code className="font-mono">GET /v1/balance</code> langsung menggunakan Bearer token Anda:
          </p>
          <pre className="mt-3 overflow-x-auto rounded-xl border border-slate-200 bg-slate-50 p-4 font-mono text-xs text-slate-800">
            <code>{`curl -s https://ray-ai-gateway.vercel.app/v1/balance \\\n  -H "Authorization: Bearer ray-YOUR_API_KEY"`}</code>
          </pre>
        </section>
      </main>
    </div>
  );
}
