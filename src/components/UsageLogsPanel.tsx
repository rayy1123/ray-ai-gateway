'use client';

import type { UsageLogRow } from '@/lib/supabase';
import { ModelLogo } from '@/components/ModelLogo';
import { formatCompactNumber } from '@/lib/key-status';

export interface UsageLogWithKey extends UsageLogRow {
  api_keys?: {
    name?: string | null;
    key_prefix?: string | null;
  } | null;
}

interface UsageLogsPanelProps {
  logs: UsageLogWithKey[];
  loading: boolean;
  selectedKeyId: string;
  selectedKeyName: string | null;
  onClearFilter: () => void;
}

function formatTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '-';
  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  }).format(date);
}

export function UsageLogsPanel({
  logs,
  loading,
  selectedKeyId,
  selectedKeyName,
  onClearFilter,
}: UsageLogsPanelProps) {
  return (
    <section className="rounded-2xl border border-slate-200 bg-white">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-4">
        <div>
          <h2 className="text-base font-semibold text-slate-900">Log Pemakaian Terbaru</h2>
          <p className="text-xs text-slate-500">
            {selectedKeyId && selectedKeyName
              ? `Menampilkan aktivitas untuk ${selectedKeyName}`
              : 'Menampilkan 50 request terbaru di seluruh key pembeli'}
          </p>
        </div>

        {selectedKeyId && (
          <button
            type="button"
            onClick={onClearFilter}
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            Tampilkan Semua Pembeli
          </button>
        )}
      </div>

      {/* Mobile Card List */}
      <div className="divide-y divide-slate-200 md:hidden">
        {loading ? (
          <div className="px-4 py-8 text-center text-sm text-slate-500">
            Memuat log pemakaian...
          </div>
        ) : logs.length === 0 ? (
          <div className="px-4 py-8 text-center text-sm text-slate-500">
            Belum ada log pemakaian tercatat.
          </div>
        ) : (
          logs.map((log) => {
            const isOk = log.status_code >= 200 && log.status_code < 400;
            return (
              <div key={log.id} className="space-y-2 p-4">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="font-medium text-slate-900">
                      {log.api_keys?.name ?? 'Key terhapus'}
                    </div>
                    <div className="text-[11px] text-slate-500">{formatTime(log.created_at)}</div>
                  </div>
                  <span
                    className={`inline-flex shrink-0 items-center rounded-md px-2 py-0.5 font-mono text-xs font-medium ${
                      isOk ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-red-700'
                    }`}
                  >
                    {log.status_code}
                  </span>
                </div>

                <div className="flex items-center gap-2 text-xs text-slate-700">
                  {log.model && <ModelLogo modelId={log.model} size="xs" />}
                  <span className="truncate font-mono">{log.model ?? log.path}</span>
                  {log.is_stream && (
                    <span className="shrink-0 rounded bg-blue-50 px-1.5 py-0.5 text-[10px] font-medium text-blue-700">
                      SSE
                    </span>
                  )}
                </div>

                <div className="flex items-center justify-between font-mono text-[11px] text-slate-500">
                  <span>{formatCompactNumber(log.total_tokens)} tok</span>
                  <span>{formatCompactNumber(log.latency_ms)} ms</span>
                </div>
              </div>
            );
          })
        )}
      </div>

      <div className="hidden overflow-x-auto md:block">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-600">
            <tr>
              <th className="px-4 py-3">Waktu</th>
              <th className="px-4 py-3">Pembeli</th>
              <th className="px-4 py-3">Endpoint &amp; Model</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3 text-right">Token (In / Out / Total)</th>
              <th className="px-4 py-3 text-right">Latensi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200 bg-white text-slate-700">
            {loading ? (
              <tr>
                <td colSpan={6} className="px-4 py-8 text-center text-sm text-slate-500">
                  Memuat log pemakaian...
                </td>
              </tr>
            ) : logs.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-4 py-8 text-center text-sm text-slate-500">
                  Belum ada log pemakaian tercatat.
                </td>
              </tr>
            ) : (
              logs.map((log) => {
                const isOk = log.status_code >= 200 && log.status_code < 400;
                return (
                  <tr key={log.id} className="hover:bg-slate-50/70">
                    <td className="whitespace-nowrap px-4 py-3 text-xs text-slate-500">
                      {formatTime(log.created_at)}
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-medium text-slate-900">
                        {log.api_keys?.name ?? 'Key terhapus'}
                      </div>
                      {log.api_keys?.key_prefix && (
                        <div className="font-mono text-xs text-slate-500">
                          {log.api_keys.key_prefix}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-1.5">
                        <span className="font-mono text-xs font-semibold text-slate-800">
                          {log.method}
                        </span>
                        <span className="font-mono text-xs text-slate-600">{log.path}</span>
                        {log.is_stream && (
                          <span className="rounded bg-blue-50 px-1.5 py-0.5 text-[11px] font-medium text-blue-700">
                            SSE
                          </span>
                        )}
                      </div>
                      <div className="mt-0.5 flex items-center gap-1.5 font-mono text-xs text-slate-500">
                        {log.model && <ModelLogo modelId={log.model} size="xs" bare />}
                        <span>{log.model ?? '-'}</span>
                      </div>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3">
                      <span
                        className={`inline-flex items-center rounded-md px-2 py-0.5 font-mono text-xs font-medium ${
                          isOk
                            ? 'bg-emerald-50 text-emerald-700'
                            : 'bg-red-50 text-red-700'
                        }`}
                      >
                        {log.status_code}
                      </span>
                      {log.error_code && (
                        <div className="mt-0.5 font-mono text-[11px] text-red-600">
                          {log.error_code}
                        </div>
                      )}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-right font-mono text-xs">
                      <span className="text-slate-500">
                        {formatCompactNumber(log.prompt_tokens)} /{' '}
                        {formatCompactNumber(log.completion_tokens)} /{' '}
                      </span>
                      <span className="font-semibold text-slate-900">
                        {formatCompactNumber(log.total_tokens)}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-right font-mono text-xs text-slate-500">
                      {formatCompactNumber(log.latency_ms)} ms
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}
