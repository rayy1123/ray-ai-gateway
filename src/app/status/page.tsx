'use client';

import { useCallback, useEffect, useState } from 'react';
import { Activity, CheckCircle2, AlertTriangle } from 'lucide-react';
import { Navbar } from '@/components/Navbar';
import { ModelLogo } from '@/components/ModelLogo';
import { formatCompactNumber } from '@/lib/key-status';

interface StatusSummary {
  window: string;
  totalRequests: number;
  successRate: number;
  avgLatencyMs: number;
  totalTokens: number;
}

interface ModelStatusItem {
  model: string;
  requests: number;
  successRate: number;
  avgLatencyMs: number;
  totalTokens: number;
  status: 'operational' | 'degraded';
}

export default function StatusPage() {
  const [windowKey, setWindowKey] = useState<'60m' | '24h' | '7d' | '30d'>('24h');
  const [summary, setSummary] = useState<StatusSummary | null>(null);
  const [models, setModels] = useState<ModelStatusItem[]>([]);
  const [loading, setLoading] = useState(true);

  const loadStatus = useCallback(async (win: string) => {
    setLoading(true);
    try {
      const res = await fetch(`/api/public/status?window=${win}`, { cache: 'no-store' });
      const json = (await res.json()) as {
        summary?: StatusSummary;
        models?: ModelStatusItem[];
      };
      if (res.ok) {
        setSummary(json.summary ?? null);
        setModels(json.models ?? []);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadStatus(windowKey);
  }, [loadStatus, windowKey]);

  const hasDegraded = models.some((m) => m.status === 'degraded');

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <Navbar active="docs" />

      <main className="mx-auto max-w-5xl space-y-8 px-4 py-12 sm:px-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
              Status &amp; Performa Layanan
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Statistik ketersediaan, tingkat keberhasilan, dan latensi respons model Ray AI secara langsung.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                ['60m', '60 Menit'],
                ['24h', '24 Jam'],
                ['7d', '7 Hari'],
                ['30d', '30 Hari'],
              ] as const
            ).map(([val, label]) => (
              <button
                key={val}
                type="button"
                onClick={() => setWindowKey(val)}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                  windowKey === val
                    ? 'bg-slate-900 text-white'
                    : 'bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-100'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div
          className={`flex items-center gap-3 rounded-2xl border p-4 ${
            hasDegraded
              ? 'border-amber-200 bg-amber-50 text-amber-900'
              : 'border-emerald-200 bg-emerald-50 text-emerald-900'
          }`}
        >
          {hasDegraded ? (
            <AlertTriangle className="h-5 w-5 shrink-0 text-amber-600" />
          ) : (
            <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600" />
          )}
          <span className="text-sm font-medium">
            {hasDegraded
              ? 'Sebagian model sedang mengalami gangguan latensi atau error sementara.'
              : 'Seluruh sistem Ray AI API beroperasi normal.'}
          </span>
        </div>

        <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-5">
            <div className="text-xs font-medium text-slate-500">Total Request</div>
            <div className="mt-2 text-2xl font-bold text-slate-900">
              {loading ? '...' : formatCompactNumber(summary?.totalRequests ?? 0)}
            </div>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-5">
            <div className="text-xs font-medium text-slate-500">Tingkat Sukses</div>
            <div className="mt-2 text-2xl font-bold text-emerald-700">
              {loading ? '...' : `${summary?.successRate ?? 100}%`}
            </div>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-5">
            <div className="text-xs font-medium text-slate-500">Rata-rata Latensi</div>
            <div className="mt-2 text-2xl font-bold text-slate-900">
              {loading ? '...' : `${formatCompactNumber(summary?.avgLatencyMs ?? 0)} ms`}
            </div>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-5">
            <div className="text-xs font-medium text-slate-500">Volume Token</div>
            <div className="mt-2 text-2xl font-bold text-slate-900">
              {loading ? '...' : formatCompactNumber(summary?.totalTokens ?? 0)}
            </div>
          </div>
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-6">
          <div className="flex items-center gap-2">
            <Activity className="h-4 w-4 text-blue-600" />
            <h2 className="text-base font-semibold text-slate-900">Status Per Model</h2>
          </div>

          {loading ? (
            <p className="mt-4 text-sm text-slate-500">Memuat data performa...</p>
          ) : models.length === 0 ? (
            <p className="mt-4 text-sm text-slate-500">
              Belum ada lalu lintas request tercatat pada rentang waktu ini.
            </p>
          ) : (
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              {models.map((item) => (
                <div
                  key={item.model}
                  className="flex flex-col gap-2 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <ModelLogo modelId={item.model} size="sm" />
                    <div className="min-w-0">
                      <div className="truncate font-mono text-sm font-semibold text-slate-900">
                        {item.model}
                      </div>
                      <div className="mt-0.5 text-xs text-slate-500">
                        {formatCompactNumber(item.requests)} req · {item.avgLatencyMs} ms ·{' '}
                        {formatCompactNumber(item.totalTokens)} token
                      </div>
                    </div>
                  </div>
                  <span
                    className={`self-start rounded-md px-2.5 py-1 text-xs font-semibold sm:self-auto ${
                      item.status === 'operational'
                        ? 'bg-emerald-50 text-emerald-700'
                        : 'bg-amber-50 text-amber-800'
                    }`}
                  >
                    {item.successRate}% ·{' '}
                    {item.status === 'operational' ? 'Operational' : 'Degraded'}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
