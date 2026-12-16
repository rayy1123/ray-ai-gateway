'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  Activity,
  Check,
  KeyRound,
  LogOut,
  Pencil,
  Plus,
  QrCode,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldAlert,
  Store,
  Tag,
  Trash2,
  Power,
  Filter,
  X,
} from 'lucide-react';
import { Navbar } from '@/components/Navbar';
import {
  KeyFormModal,
  type KeyFormPayload,
  type PublicApiKey,
} from '@/components/KeyFormModal';
import { CreatedKeyModal } from '@/components/CreatedKeyModal';
import { UsageLogsPanel, type UsageLogWithKey } from '@/components/UsageLogsPanel';
import { ModelCatalogTable } from '@/components/ModelCatalogTable';
import { AdminSellerPanel } from '@/components/AdminSellerPanel';
import { RayPointAmount } from '@/components/RayPointBadge';
import {
  deriveKeyStatus,
  formatCompactNumber,
  formatQuotaProgress,
  type DerivedKeyStatus,
} from '@/lib/key-status';
import { formatIdr } from '@/lib/models-catalog';

interface AdminKeyRow extends PublicApiKey {
  customers?: {
    name?: string | null;
    email?: string | null;
  } | null;
}

interface AdminTopupOrder {
  id: string;
  customer_id: string;
  package_name: string;
  amount_idr: number;
  sender_name: string | null;
  notes: string | null;
  status: 'pending' | 'approved' | 'rejected';
  admin_note: string | null;
  created_at: string;
  customers?: {
    name?: string | null;
    email?: string | null;
    balance_idr?: number | null;
  } | null;
}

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

function formatDateTime(iso: string | null): string {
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
  const [activeTab, setActiveTab] = useState<'keys' | 'topups' | 'pricing' | 'store'>('keys');
  const [keys, setKeys] = useState<AdminKeyRow[]>([]);
  const [summary, setSummary] = useState<SummaryStats>({
    totalKeys: 0,
    activeKeys: 0,
    totalRequests: 0,
    totalTokens: 0,
  });
  const [logs, setLogs] = useState<UsageLogWithKey[]>([]);
  const [topups, setTopups] = useState<AdminTopupOrder[]>([]);
  const [loadingKeys, setLoadingKeys] = useState(true);
  const [loadingLogs, setLoadingLogs] = useState(true);
  const [loadingTopups, setLoadingTopups] = useState(true);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | DerivedKeyStatus>('all');
  const [selectedLogKeyId, setSelectedLogKeyId] = useState('');

  const [formState, setFormState] = useState<{
    open: boolean;
    mode: 'create' | 'edit';
    target?: AdminKeyRow | null;
  }>({ open: false, mode: 'create', target: null });
  const [createdKeyModal, setCreatedKeyModal] = useState<{
    name: string;
    rawKey: string;
  } | null>(null);
  const [busyKeyId, setBusyKeyId] = useState<string | null>(null);
  const [busyTopupId, setBusyTopupId] = useState<string | null>(null);

  const fetchKeys = useCallback(async () => {
    setLoadingKeys(true);
    try {
      const res = await fetch('/api/admin/keys', { cache: 'no-store' });
      if (res.status === 401) {
        router.push('/login');
        return;
      }
      const json = (await res.json()) as {
        keys?: AdminKeyRow[];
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
          router.push('/login');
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

  const fetchTopups = useCallback(async () => {
    setLoadingTopups(true);
    try {
      const res = await fetch('/api/admin/topups', { cache: 'no-store' });
      if (res.status === 401) {
        router.push('/login');
        return;
      }
      const json = (await res.json()) as { orders?: AdminTopupOrder[]; error?: string };
      if (!res.ok) throw new Error(json.error ?? 'Gagal memuat daftar top up.');
      setTopups(json.orders ?? []);
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Gagal memuat pembayaran QRIS.');
    } finally {
      setLoadingTopups(false);
    }
  }, [router]);

  useEffect(() => {
    void fetchKeys();
    void fetchTopups();
  }, [fetchKeys, fetchTopups]);

  useEffect(() => {
    void fetchLogs(selectedLogKeyId);
  }, [fetchLogs, selectedLogKeyId]);

  const pendingTopupCount = useMemo(
    () => topups.filter((t) => t.status === 'pending').length,
    [topups]
  );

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
        (k.notes ?? '').toLowerCase().includes(q) ||
        (k.customers?.email ?? '').toLowerCase().includes(q)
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
        key?: AdminKeyRow;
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

  const handleToggleActive = async (item: AdminKeyRow) => {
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

  const handleResetUsage = async (item: AdminKeyRow) => {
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

  const handleRegenerateKey = async (item: AdminKeyRow) => {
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

  const handleDeleteKey = async (item: AdminKeyRow) => {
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

  const handleTopupDecision = async (order: AdminTopupOrder, action: 'approve' | 'reject') => {
    const label = action === 'approve' ? 'Setujui' : 'Tolak';
    if (
      !window.confirm(
        `${label} pembayaran ${formatIdr(order.amount_idr)} dari ${order.customers?.name ?? order.sender_name ?? 'pembeli'}?`
      )
    ) {
      return;
    }
    setBusyTopupId(order.id);
    setErrorBanner(null);
    try {
      const res = await fetch(`/api/admin/topups/${order.id}`, {
        method: 'PATCH',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ action }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(json.error ?? 'Gagal memproses top up.');
      await fetchTopups();
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Gagal memproses top up.');
    } finally {
      setBusyTopupId(null);
    }
  };

  const handleLogout = async () => {
    await fetch('/api/auth/logout', { method: 'POST' });
    router.push('/login');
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

      <main className="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:px-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              Dashboard Admin Ray AI
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Kelola API key <code className="font-mono text-xs text-slate-800">ray-...</code>, pasangan upstream key, verifikasi QRIS, dan acuan harga model.
            </p>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => {
                void fetchKeys();
                void fetchTopups();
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

        {/* Admin Navigation Tabs */}
        <div className="flex flex-nowrap gap-2 overflow-x-auto border-b border-slate-200 pb-3 sm:flex-wrap sm:overflow-visible">
          <button
            type="button"
            onClick={() => setActiveTab('keys')}
            className={`inline-flex shrink-0 items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium transition-colors ${
              activeTab === 'keys'
                ? 'bg-slate-900 text-white'
                : 'bg-white text-slate-700 ring-1 ring-slate-200 hover:bg-slate-50'
            }`}
          >
            <KeyRound className="h-4 w-4" />
            API Keys &amp; Log
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('topups')}
            className={`inline-flex shrink-0 items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium transition-colors ${
              activeTab === 'topups'
                ? 'bg-slate-900 text-white'
                : 'bg-white text-slate-700 ring-1 ring-slate-200 hover:bg-slate-50'
            }`}
          >
            <QrCode className="h-4 w-4" />
            Pembayaran QRIS
            {pendingTopupCount > 0 && (
              <span className="rounded-full bg-amber-400 px-2 py-0.5 text-xs font-bold text-slate-900">
                {pendingTopupCount}
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('pricing')}
            className={`inline-flex shrink-0 items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium transition-colors ${
              activeTab === 'pricing'
                ? 'bg-slate-900 text-white'
                : 'bg-white text-slate-700 ring-1 ring-slate-200 hover:bg-slate-50'
            }`}
          >
            <Tag className="h-4 w-4" />
            Acuan Harga Model (+100%)
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('store')}
            className={`inline-flex shrink-0 items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium transition-colors ${
              activeTab === 'store'
                ? 'bg-slate-900 text-white'
                : 'bg-white text-slate-700 ring-1 ring-slate-200 hover:bg-slate-50'
            }`}
          >
            <Store className="h-4 w-4" />
            Panel Penjual &amp; Order
          </button>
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

        {activeTab === 'keys' && (
          <>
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
                    placeholder="Cari nama, email, atau prefix..."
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

              {/* Mobile Key Cards */}
              <div className="divide-y divide-slate-200 md:hidden">
                {loadingKeys ? (
                  <div className="px-4 py-8 text-center text-sm text-slate-500">
                    Memuat daftar API key...
                  </div>
                ) : filteredKeys.length === 0 ? (
                  <div className="px-4 py-8 text-center text-sm text-slate-500">
                    Belum ada API key yang cocok.
                  </div>
                ) : (
                  filteredKeys.map((item) => {
                    const status = deriveKeyStatus(item);
                    const badge = STATUS_BADGE[status];
                    const reqProg = formatQuotaProgress(item.used_requests, item.max_requests);
                    const tokProg = formatQuotaProgress(item.used_total_tokens, item.max_tokens);
                    const isBusy = busyKeyId === item.id;

                    return (
                      <div key={item.id} className="space-y-3 p-4">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="font-semibold text-slate-900">{item.name}</div>
                            {item.customers?.email && (
                              <div className="truncate text-xs text-blue-700">
                                {item.customers.name} ({item.customers.email})
                              </div>
                            )}
                            <div className="mt-0.5 font-mono text-xs text-slate-500">
                              {item.key_prefix} · Upstream: {item.upstream_key_prefix ?? 'Default Env'}
                            </div>
                          </div>
                          <span
                            className={`inline-flex shrink-0 items-center rounded-md border px-2 py-0.5 text-xs font-medium ${badge.className}`}
                          >
                            {badge.label}
                          </span>
                        </div>

                        <div className="grid grid-cols-2 gap-2 text-xs">
                          <div className="rounded-lg bg-slate-50 p-2">
                            <div className="text-[10px] text-slate-500">Kuota Request</div>
                            <div className="mt-0.5 font-mono font-medium text-slate-800">
                              {reqProg.label}
                            </div>
                          </div>
                          <div className="rounded-lg bg-slate-50 p-2">
                            <div className="text-[10px] text-slate-500">Kuota Token</div>
                            <div className="mt-0.5 font-mono font-medium text-slate-800">
                              {tokProg.label}
                            </div>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-[11px] text-slate-500">
                            Exp: {formatDateTime(item.expires_at)}
                          </span>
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
                              title="Edit key"
                              className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-100 disabled:opacity-50"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleResetUsage(item)}
                              title="Reset kuota"
                              className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-100 disabled:opacity-50"
                            >
                              <RotateCcw className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleRegenerateKey(item)}
                              title="Regen secret"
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
                              title="Filter log"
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
                          Belum ada API key yang cocok.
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
                              {item.customers?.email && (
                                <div className="text-xs text-blue-700">
                                  Akun: {item.customers.name} ({item.customers.email})
                                </div>
                              )}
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
                              <div>{formatDateTime(item.expires_at)}</div>
                              <div className="mt-0.5 text-[11px] text-slate-400">
                                Dipakai: {item.last_used_at ? formatDateTime(item.last_used_at) : 'Belum'}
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
                                  title="Edit batas, masa aktif & upstream key"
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
          </>
        )}

        {activeTab === 'topups' && (
          <section className="rounded-2xl border border-slate-200 bg-white">
            <div className="border-b border-slate-200 px-5 py-4">
              <h2 className="text-base font-semibold text-slate-900">
                Verifikasi Pembayaran QRIS Customer
              </h2>
              <p className="text-xs text-slate-500">
                Setujui konfirmasi transfer QRIS untuk menambahkan saldo kuota customer secara otomatis.
              </p>
            </div>
            {/* Mobile QRIS Cards */}
            <div className="divide-y divide-slate-200 md:hidden">
              {loadingTopups ? (
                <div className="px-4 py-8 text-center text-sm text-slate-500">
                  Memuat daftar pembayaran QRIS...
                </div>
              ) : topups.length === 0 ? (
                <div className="px-4 py-8 text-center text-sm text-slate-500">
                  Belum ada pengajuan pembayaran QRIS.
                </div>
              ) : (
                topups.map((order) => {
                  const busy = busyTopupId === order.id;
                  return (
                    <div key={order.id} className="space-y-2.5 p-4">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="font-semibold text-slate-900">
                            {order.customers?.name ?? '-'}
                          </div>
                          <div className="truncate text-xs text-slate-500">
                            {order.customers?.email ?? '-'}
                          </div>
                          <div className="mt-0.5 text-[11px] text-slate-400">
                            {formatDateTime(order.created_at)}
                          </div>
                        </div>
                        <span
                          className={`inline-flex shrink-0 rounded-md px-2 py-0.5 text-xs font-medium ${
                            order.status === 'approved'
                              ? 'bg-emerald-50 text-emerald-700'
                              : order.status === 'rejected'
                                ? 'bg-red-50 text-red-700'
                                : 'bg-amber-50 text-amber-800'
                          }`}
                        >
                          {order.status === 'approved'
                            ? 'Disetujui'
                            : order.status === 'rejected'
                              ? 'Ditolak'
                              : 'Pending'}
                        </span>
                      </div>

                      <div className="rounded-lg bg-slate-50 p-2.5 text-xs">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-medium text-slate-800">{order.package_name}</span>
                          <RayPointAmount rp={order.amount_idr} size="xs" className="font-bold text-blue-700" />
                        </div>
                        {order.sender_name && (
                          <div className="mt-1 text-slate-600">Pengirim: {order.sender_name}</div>
                        )}
                        {order.notes && <div className="mt-0.5 text-slate-400">{order.notes}</div>}
                      </div>

                      {order.status === 'pending' && (
                        <div className="grid grid-cols-2 gap-2">
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => handleTopupDecision(order, 'approve')}
                            className="inline-flex items-center justify-center gap-1 rounded-lg bg-emerald-600 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
                          >
                            <Check className="h-3.5 w-3.5" />
                            Setujui
                          </button>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => handleTopupDecision(order, 'reject')}
                            className="inline-flex items-center justify-center gap-1 rounded-lg border border-red-200 px-3 py-2 text-xs font-semibold text-red-600 hover:bg-red-50 disabled:opacity-50"
                          >
                            <X className="h-3.5 w-3.5" />
                            Tolak
                          </button>
                        </div>
                      )}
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
                    <th className="px-4 py-3">Customer</th>
                    <th className="px-4 py-3">Paket &amp; Pengirim</th>
                    <th className="px-4 py-3 text-right">Nominal</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {loadingTopups ? (
                    <tr>
                      <td colSpan={6} className="px-4 py-8 text-center text-sm text-slate-500">
                        Memuat daftar pembayaran QRIS...
                      </td>
                    </tr>
                  ) : topups.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-4 py-8 text-center text-sm text-slate-500">
                        Belum ada pengajuan pembayaran QRIS.
                      </td>
                    </tr>
                  ) : (
                    topups.map((order) => {
                      const busy = busyTopupId === order.id;
                      return (
                        <tr key={order.id} className="hover:bg-slate-50/70">
                          <td className="whitespace-nowrap px-4 py-3 text-xs text-slate-500">
                            {formatDateTime(order.created_at)}
                          </td>
                          <td className="px-4 py-3">
                            <div className="font-semibold text-slate-900">
                              {order.customers?.name ?? '-'}
                            </div>
                            <div className="text-xs text-slate-500">
                              {order.customers?.email ?? '-'}
                            </div>
                          </td>
                          <td className="px-4 py-3">
                            <div className="font-medium text-slate-900">{order.package_name}</div>
                            {order.sender_name && (
                              <div className="text-xs text-slate-600">
                                Pengirim: {order.sender_name}
                              </div>
                            )}
                            {order.notes && (
                              <div className="text-xs text-slate-400">{order.notes}</div>
                            )}
                          </td>
                          <td className="whitespace-nowrap px-4 py-3 text-right font-mono font-semibold text-slate-900">
                            <div className="flex justify-end">
                              <RayPointAmount rp={order.amount_idr} size="xs" />
                            </div>
                            <div className="text-[11px] font-normal text-slate-400">
                              {formatIdr(order.amount_idr)}
                            </div>
                          </td>
                          <td className="whitespace-nowrap px-4 py-3">
                            <span
                              className={`inline-flex rounded-md px-2 py-0.5 text-xs font-medium ${
                                order.status === 'approved'
                                  ? 'bg-emerald-50 text-emerald-700'
                                  : order.status === 'rejected'
                                    ? 'bg-red-50 text-red-700'
                                    : 'bg-amber-50 text-amber-800'
                              }`}
                            >
                              {order.status === 'approved'
                                ? 'Disetujui'
                                : order.status === 'rejected'
                                  ? 'Ditolak'
                                  : 'Pending'}
                            </span>
                          </td>
                          <td className="whitespace-nowrap px-4 py-3 text-right">
                            {order.status === 'pending' ? (
                              <div className="inline-flex items-center gap-1.5">
                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={() => handleTopupDecision(order, 'approve')}
                                  className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
                                >
                                  <Check className="h-3.5 w-3.5" />
                                  Setujui
                                </button>
                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={() => handleTopupDecision(order, 'reject')}
                                  className="inline-flex items-center gap-1 rounded-lg border border-red-200 px-2.5 py-1.5 text-xs font-semibold text-red-600 hover:bg-red-50 disabled:opacity-50"
                                >
                                  <X className="h-3.5 w-3.5" />
                                  Tolak
                                </button>
                              </div>
                            ) : (
                              <span className="text-xs text-slate-400">Selesai</span>
                            )}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {activeTab === 'pricing' && (
          <section className="space-y-4">
            <div>
              <h2 className="text-lg font-semibold text-slate-900">
                Acuan Harga Modal vs Harga Jual Ray AI (+100%)
              </h2>
              <p className="text-xs text-slate-600">
                Gunakan tabel ini sebagai patokan saat menentukan kuota token/request customer setelah pembayaran QRIS masuk.
              </p>
            </div>
            <ModelCatalogTable mode="admin" />
          </section>
        )}

        {activeTab === 'store' && <AdminSellerPanel />}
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
