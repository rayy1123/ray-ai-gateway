'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  Activity,
  KeyRound,
  LogOut,
  Pencil,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldAlert,
  Trash2,
  Power,
  Filter,
} from 'lucide-react';
import { Navbar } from '@/components/Navbar';
import {
  KeyFormModal,
  type KeyFormPayload,
  type PublicApiKey,
} from '@/components/KeyFormModal';
import { CreatedKeyModal } from '@/components/CreatedKeyModal';
import { UsageLogsPanel, type UsageLogWithKey } from '@/components/UsageLogsPanel';
import {
  deriveKeyStatus,
  formatCompactNumber,
  formatQuotaProgress,
  type DerivedKeyStatus,
} from '@/lib/key-status';

interface SummaryStats {
  totalKeys: number;
  activeKeys: number;
  totalRequests: number;
  totalTokens: number;
}

const STATUS_BADGE: Record<DerivedKeyStatus, { label: string; className: string }> = {
  active: { label: 'Aktif', className: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  disabled: { label: 'Nonaktif', className: 'bg-slate-100 text-slate-700 border-slate-200' },
  expired: { label: 'Kedaluwarsa', className: 'bg-amber-50 text-amber-800 border-amber-200' },
  quota_exceeded: { label: 'Kuota Habis', className: 'bg-red-50 text-red-700 border-red-200' },
};

function formatExpiry(iso: string | null): string {
  if (!iso) return 'Selamanya';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '-';
  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(d);
}

export function AdminDashboard() {
  const router = useRouter();
  const [keys, setKeys] = useState<PublicApiKey[]>([]);
  const [summary, setSummary] = useState<SummaryStats>({
    totalKeys: 0,
    activeKeys: 0,
    totalRequests: 0,
    totalTokens: 0,
  });
  const [logs, setLogs] = useState<UsageLogWithKey[]>([]);
  const [loadingKeys, setLoadingKeys] = useState(true);
  const [loadingLogs, setLoadingLogs] = useState(true);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | DerivedKeyStatus>('all');
  const [selectedLogKeyId, setSelectedLogKeyId] = useState('');

  const [formState, setFormState] = useState<{
    open: boolean;
    mode: 'create' | 'edit';
    target?: PublicApiKey | null;
  }>({ open: false, mode: 'create', target: null });
  const [createdKeyModal, setCreatedKeyModal] = useState<{
    name: string;
    rawKey: string;
  } | null>(null);
  const [busyKeyId, setBusyKeyId] = useState<string | null>(null);

  const fetchKeys = useCallback(async () => {
    setLoadingKeys(true);
    try {
      const res = await fetch('/api/admin/keys', { cache: 'no-store' });
      if (res.status === 401) {
        router.push('/admin/login');
        return;
      }
      const json = (await res.json()) as {
        keys?: PublicApiKey[];
        summary?: SummaryStats;
        error?: string;
      };
      if (!res.ok) {
        throw new Error(json.error ?? 'Gagal memuat daftar API key.');
      }
      setKeys(json.keys ?? []);
      if (json.summary) {
        setSummary(json.summary);
      }
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Gagal memuat API key.');
    } finally {
      setLoadingKeys(false);
    }
  }, [router]);

  const fetchLogs = useCallback(
    async (apiKeyId: string) => {
      setLoadingLogs(true);
      try {
        const qs = new URLSearchParams({ limit: '50' });
        if (apiKeyId) qs.set('apiKeyId', apiKeyId);
        const res = await fetch(`/api/admin/logs?${qs.toString()}`, { cache: 'no-store' });
        if (res.status === 401) {
          router.push('/admin/login');
          return;
        }
        const json = (await res.json()) as { logs?: UsageLogWithKey[]; error?: string };
        if (!res.ok) {
          throw new Error(json.error ?? 'Gagal memuat log pemakaian.');
        }
        setLogs(json.logs ?? []);
      } catch (err) {
        setErrorBanner(err instanceof Error ? err.message : 'Gagal memuat log.');
      } finally {
        setLoadingLogs(false);
      }
    },
    [router]
  );

  useEffect(() => {
    void fetchKeys();
  }, [fetchKeys]);

  useEffect(() => {
    void fetchLogs(selectedLogKeyId);
  }, [fetchLogs, selectedLogKeyId]);

  const filteredKeys = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return keys.filter((k) => {
      const status = deriveKeyStatus(k);
      if (statusFilter !== 'all' && status !== statusFilter) {
        return false;
      }
      if (!q) return true;
      return (
        k.name.toLowerCase().includes(q) ||
        k.key_prefix.toLowerCase().includes(q) ||
        (k.notes ?? '').toLowerCase().includes(q)
      );
    });
  }, [keys, searchQuery, statusFilter]);

  const selectedLogKeyName = useMemo(() => {
    if (!selectedLogKeyId) return null;
    return keys.find((k) => k.id === selectedLogKeyId)?.name ?? null;
  }, [keys, selectedLogKeyId]);

  const handleSaveKey = async (payload: KeyFormPayload) => {
    setErrorBanner(null);
    if (formState.mode === 'create') {
      const res = await fetch('/api/admin/keys', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const json = (await res.json()) as {
        key?: PublicApiKey;
        rawKey?: string;
        error?: string;
      };
      if (!res.ok || !json.rawKey) {
        throw new Error(json.error ?? 'Gagal membuat key baru.');
      }
      setFormState({ open: false, mode: 'create', target: null });
      setCreatedKeyModal({ name: payload.name, rawKey: json.rawKey });
      await fetchKeys();
      return;
    }

    if (!formState.target) return;
    const res = await fetch(`/api/admin/keys/${formState.target.id}`, {
      method: 'PATCH',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ action: 'update', ...payload }),
    });
    const json = (await res.json()) as { error?: string };
    if (!res.ok) {
      throw new Error(json.error ?? 'Gagal menyimpan perubahan key.');
    }
    setFormState({ open: false, mode: 'create', target: null });
    await fetchKeys();
  };

  const handleToggleActive = async (item: PublicApiKey) => {
    setBusyKeyId(item.id);
    setErrorBanner(null);
    try {
      const res = await fetch(`/api/admin/keys/${item.id}`, {
        method: 'PATCH',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ action: 'update', isActive: !item.is_active }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(json.error ?? 'Gagal mengubah status key.');
      await fetchKeys();
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Gagal mengubah status.');
    } finally {
      setBusyKeyId(null);
    }
  };

  const handleResetUsage = async (item: PublicApiKey) => {
    if (!window.confirm(`Reset hitungan request dan token untuk "${item.name}" ke 0?`)) {
      return;
    }
    setBusyKeyId(item.id);
    setErrorBanner(null);
    try {
      const res = await fetch(`/api/admin/keys/${item.id}`, {
        method: 'PATCH',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ action: 'reset_usage' }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(json.error ?? 'Gagal mereset kuota.');
      await fetchKeys();
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Gagal mereset kuota.');
    } finally {
      setBusyKeyId(null);
    }
  };

  const handleRegenerateKey = async (item: PublicApiKey) => {
    if (
      !window.confirm(
        `Terbitkan ulang secret key untuk "${item.name}"? Key lama akan langsung berhenti berfungsi.`
      )
    ) {
      return;
    }
    setBusyKeyId(item.id);
    setErrorBanner(null);
    try {
      const res = await fetch(`/api/admin/keys/${item.id}`, {
        method: 'PATCH',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ action: 'regenerate' }),
      });
      const json = (await res.json()) as { rawKey?: string; error?: string };
      if (!res.ok || !json.rawKey) throw new Error(json.error ?? 'Gagal regenerate key.');
      setCreatedKeyModal({ name: item.name, rawKey: json.rawKey });
      await fetchKeys();
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Gagal regenerate key.');
    } finally {
      setBusyKeyId(null);
    }
  };

  const handleDeleteKey = async (item: PublicApiKey) => {
    if (
      !window.confirm(
        `Hapus permanen key "${item.name}" (${item.key_prefix}) beserta seluruh lognya?`
      )
    ) {
      return;
    }
    setBusyKeyId(item.id);
    setErrorBanner(null);
    try {
      const res = await fetch(`/api/admin/keys/${item.id}`, {
        method: 'DELETE',
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(json.error ?? 'Gagal menghapus key.');
      if (selectedLogKeyId === item.id) setSelectedLogKeyId('');
      await Promise.all([fetchKeys(), fetchLogs(selectedLogKeyId === item.id ? '' : selectedLogKeyId)]);
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Gagal menghapus key.');
    } finally {
      setBusyKeyId(null);
    }
  };

  const handleLogout = async () => {
    await fetch('/api/admin/logout', { method: 'POST' });
    router.push('/admin/login');
    router.refresh();
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <Navbar
        active="admin"
        rightSlot={
          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            <LogOut className="h-4 w-4 text-slate-500" />
            Keluar
          </button>
        }
      />

      <main className="mx-auto max-w-6xl space-y-8 px-4 py-8 sm:px-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              Dashboard API Ray AI
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Kelola key <code className="font-mono text-xs text-slate-800">ray-...</code> pembeli, pasangan upstream key, batas kuota, masa aktif, dan pantau pemakaian.
            </p>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => {
                void fetchKeys();
                void fetchLogs(selectedLogKeyId);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              <RefreshCw className="h-4 w-4 text-slate-500" />
              Muat Ulang
            </button>
            <button
              type="button"
              onClick={() => setFormState({ open: true, mode: 'create', target: null })}
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white shadow-2xs hover:bg-blue-700"
            >
              <Plus className="h-4 w-4" />
              Buat Key Baru
            </button>
          </div>
        </div>

        {errorBanner && (
          <div
            role="alert"
            className="flex items-center justify-between rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
          >
            <span>{errorBanner}</span>
            <button
              type="button"
              onClick={() => setErrorBanner(null)}
              className="text-xs font-semibold underline"
            >
              Tutup
            </button>
          </div>
        )}

        <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-5">
            <div className="flex items-center justify-between text-xs font-medium text-slate-500">
              <span>Total Key Terdaftar</span>
              <KeyRound className="h-4 w-4 text-slate-400" />
            </div>
            <p className="mt-2 text-2xl font-bold text-slate-900">
              {formatCompactNumber(summary.totalKeys)}
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5">
            <div className="flex items-center justify-between text-xs font-medium text-slate-500">
              <span>Key Aktif</span>
              <ShieldAlert className="h-4 w-4 text-emerald-500" />
            </div>
            <p className="mt-2 text-2xl font-bold text-emerald-700">
              {formatCompactNumber(summary.activeKeys)}
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5">
            <div className="flex items-center justify-between text-xs font-medium text-slate-500">
              <span>Total Request</span>
              <Activity className="h-4 w-4 text-blue-500" />
            </div>
            <p className="mt-2 text-2xl font-bold text-slate-900">
              {formatCompactNumber(summary.totalRequests)}
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5">
            <div className="flex items-center justify-between text-xs font-medium text-slate-500">
              <span>Total Token Terpakai</span>
              <Activity className="h-4 w-4 text-indigo-500" />
            </div>
            <p className="mt-2 text-2xl font-bold text-slate-900">
              {formatCompactNumber(summary.totalTokens)}
            </p>
          </div>
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white">
          <div className="flex flex-col gap-3 border-b border-slate-200 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative w-full sm:max-w-xs">
              <Search className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-slate-400" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari nama pembeli atau prefix key..."
                className="w-full rounded-lg border border-slate-300 bg-white py-2 pr-3 pl-9 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-100 focus:outline-none"
              />
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  ['all', 'Semua'],
                  ['active', 'Aktif'],
                  ['disabled', 'Nonaktif'],
                  ['expired', 'Kedaluwarsa'],
                  ['quota_exceeded', 'Kuota Habis'],
                ] as const
              ).map(([value, label]) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => setStatusFilter(value)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                    statusFilter === value
                      ? 'bg-slate-900 text-white'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-600">
                <tr>
                  <th className="px-4 py-3">Pembeli &amp; Key</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Kuota Request</th>
                  <th className="px-4 py-3">Kuota Token</th>
                  <th className="px-4 py-3">Masa Aktif</th>
                  <th className="px-4 py-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 bg-white">
                {loadingKeys ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-10 text-center text-sm text-slate-500">
                      Memuat daftar API key...
                    </td>
                  </tr>
                ) : filteredKeys.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-10 text-center text-sm text-slate-500">
                      Belum ada API key yang cocok. Klik &ldquo;Buat Key Baru&rdquo; untuk membuat akses pembeli pertama.
                    </td>
                  </tr>
                ) : (
                  filteredKeys.map((item) => {
                    const status = deriveKeyStatus(item);
                    const badge = STATUS_BADGE[status];
                    const reqProg = formatQuotaProgress(item.used_requests, item.max_requests);
                    const tokProg = formatQuotaProgress(item.used_total_tokens, item.max_tokens);
                    const isBusy = busyKeyId === item.id;

                    return (
                      <tr key={item.id} className="hover:bg-slate-50/70">
                        <td className="px-4 py-3.5">
                          <div className="font-semibold text-slate-900">{item.name}</div>
                          <div className="mt-0.5 font-mono text-xs text-slate-500">
                            {item.key_prefix}
                          </div>
                          <div className="mt-0.5 text-[11px] text-slate-500">
                            Upstream:{' '}
                            <span className="font-mono text-slate-700">
                              {item.upstream_key_prefix ?? 'Default Env'}
                            </span>
                          </div>
                          {item.notes && (
                            <div className="mt-1 max-w-xs truncate text-xs text-slate-500">
                              {item.notes}
                            </div>
                          )}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3.5">
                          <span
                            className={`inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-medium ${badge.className}`}
                          >
                            {badge.label}
                          </span>
                        </td>
                        <td className="min-w-[140px] px-4 py-3.5">
                          <div className="font-mono text-xs font-medium text-slate-800">
                            {reqProg.label}
                          </div>
                          {reqProg.percent !== null && (
                            <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                              <div
                                className={`h-full rounded-full ${
                                  reqProg.percent >= 100 ? 'bg-red-500' : 'bg-blue-600'
                                }`}
                                style={{ width: `${reqProg.percent}%` }}
                              />
                            </div>
                          )}
                        </td>
                        <td className="min-w-[160px] px-4 py-3.5">
                          <div className="font-mono text-xs font-medium text-slate-800">
                            {tokProg.label}
                          </div>
                          {tokProg.percent !== null && (
                            <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                              <div
                                className={`h-full rounded-full ${
                                  tokProg.percent >= 100 ? 'bg-red-500' : 'bg-indigo-600'
                                }`}
                                style={{ width: `${tokProg.percent}%` }}
                              />
                            </div>
                          )}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3.5 text-xs text-slate-600">
                          <div>{formatExpiry(item.expires_at)}</div>
                          <div className="mt-0.5 text-[11px] text-slate-400">
                            Dipakai: {item.last_used_at ? formatExpiry(item.last_used_at) : 'Belum'}
                          </div>
                        </td>
                        <td className="whitespace-nowrap px-4 py-3.5 text-right">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleToggleActive(item)}
                              title={item.is_active ? 'Nonaktifkan key' : 'Aktifkan key'}
                              className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-100 disabled:opacity-50"
                            >
                              <Power className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() =>
                                setFormState({ open: true, mode: 'edit', target: item })
                              }
                              title="Edit batas & masa aktif"
                              className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-100 disabled:opacity-50"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleResetUsage(item)}
                              title="Reset hitungan kuota ke 0"
                              className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-100 disabled:opacity-50"
                            >
                              <RotateCcw className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleRegenerateKey(item)}
                              title="Terbitkan ulang secret key"
                              className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-100 disabled:opacity-50"
                            >
                              <RefreshCw className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() =>
                                setSelectedLogKeyId((prev) => (prev === item.id ? '' : item.id))
                              }
                              title="Filter log untuk pembeli ini"
                              className={`rounded-lg border p-1.5 disabled:opacity-50 ${
                                selectedLogKeyId === item.id
                                  ? 'border-blue-300 bg-blue-50 text-blue-700'
                                  : 'border-slate-200 text-slate-600 hover:bg-slate-100'
                              }`}
                            >
                              <Filter className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleDeleteKey(item)}
                              title="Hapus key"
                              className="rounded-lg border border-red-200 p-1.5 text-red-600 hover:bg-red-50 disabled:opacity-50"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </section>

        <UsageLogsPanel
          logs={logs}
          loading={loadingLogs}
          selectedKeyId={selectedLogKeyId}
          selectedKeyName={selectedLogKeyName}
          onClearFilter={() => setSelectedLogKeyId('')}
        />
      </main>

      {formState.open && (
        <KeyFormModal
          mode={formState.mode}
          initialKey={formState.target}
          onClose={() => setFormState({ open: false, mode: 'create', target: null })}
          onSubmit={handleSaveKey}
        />
      )}

      {createdKeyModal && (
        <CreatedKeyModal
          keyName={createdKeyModal.name}
          rawKey={createdKeyModal.rawKey}
          onClose={() => setCreatedKeyModal(null)}
        />
      )}
    </div>
  );
}
