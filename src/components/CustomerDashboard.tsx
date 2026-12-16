'use client';

import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Activity,
  BookOpen,
  CheckCircle2,
  Clock,
  Cpu,
  KeyRound,
  LogOut,
  Plus,
  Power,
  QrCode,
  RefreshCw,
  Search,
  Store,
  Trash2,
  X,
  XCircle,
} from 'lucide-react';
import { Navbar } from '@/components/Navbar';
import { CreatedKeyModal } from '@/components/CreatedKeyModal';
import { CustomerIntegrationTutorial } from '@/components/CustomerIntegrationTutorial';
import { RayPointCoin } from '@/components/RayPointBadge';
import {
  TOPUP_PACKAGES,
  formatIdr,
  formatRayPoints,
  type TopupPackagePreset,
} from '@/lib/models-catalog';
import {
  deriveKeyStatus,
  formatCompactNumber,
  formatQuotaProgress,
  type DerivedKeyStatus,
} from '@/lib/key-status';
import type { PublicApiKey } from '@/components/KeyFormModal';

interface CustomerProfile {
  id: string;
  name: string;
  email: string;
  balance_idr: number;
}

interface CustomerTopupOrder {
  id: string;
  package_name: string;
  amount_idr: number;
  sender_name: string | null;
  notes: string | null;
  status: 'pending' | 'approved' | 'rejected';
  admin_note: string | null;
  created_at: string;
}

interface CustomerDashboardProps {
  initialOrigin: string;
}

const KEY_STATUS_BADGE: Record<DerivedKeyStatus, { label: string; className: string }> = {
  active: { label: 'Aktif', className: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  disabled: { label: 'Nonaktif', className: 'bg-slate-100 text-slate-700 border-slate-200' },
  expired: { label: 'Kedaluwarsa', className: 'bg-amber-50 text-amber-800 border-amber-200' },
  quota_exceeded: { label: 'Kuota Habis', className: 'bg-red-50 text-red-700 border-red-200' },
};

export function CustomerDashboard({ initialOrigin }: CustomerDashboardProps) {
  const router = useRouter();
  const [customer, setCustomer] = useState<CustomerProfile | null>(null);
  const [keys, setKeys] = useState<PublicApiKey[]>([]);
  const [topups, setTopups] = useState<CustomerTopupOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [banner, setBanner] = useState<{ type: 'error' | 'success'; text: string } | null>(null);

  // Topup form state
  const [selectedPreset, setSelectedPreset] = useState<TopupPackagePreset>(TOPUP_PACKAGES[1]);
  const [customAmount, setCustomAmount] = useState('');
  const [senderName, setSenderName] = useState('');
  const [topupNotes, setTopupNotes] = useState('');
  const [submittingTopup, setSubmittingTopup] = useState(false);

  // Create API key form state
  const [newKeyName, setNewKeyName] = useState('');
  const [creatingKey, setCreatingKey] = useState(false);
  const [lastCreatedKey, setLastCreatedKey] = useState<string | null>(null);
  const [showDashNotice, setShowDashNotice] = useState(true);
  const [showAgenticTip, setShowAgenticTip] = useState(true);
  const [createdKeyModal, setCreatedKeyModal] = useState<{
    name: string;
    rawKey: string;
  } | null>(null);

  const dashboardStats = useMemo(() => {
    const now = Date.now();
    const activeKeys = keys.filter(
      (k) => k.is_active && (!k.expires_at || new Date(k.expires_at).getTime() > now)
    ).length;
    const totalRequests = keys.reduce((sum, k) => sum + Number(k.used_requests ?? 0), 0);
    const totalTokens = keys.reduce((sum, k) => sum + Number(k.used_total_tokens ?? 0), 0);
    return { activeKeys, totalRequests, totalTokens };
  }, [keys]);

  const loadOverview = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/customer/overview', { cache: 'no-store' });
      if (res.status === 401) {
        router.push('/login');
        return;
      }
      const json = (await res.json()) as {
        customer?: CustomerProfile;
        keys?: PublicApiKey[];
        topups?: CustomerTopupOrder[];
        error?: string;
      };
      if (!res.ok) throw new Error(json.error ?? 'Gagal memuat dashboard.');
      setCustomer(json.customer ?? null);
      setKeys(json.keys ?? []);
      setTopups(json.topups ?? []);
    } catch (err) {
      setBanner({
        type: 'error',
        text: err instanceof Error ? err.message : 'Gagal memuat dashboard.',
      });
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    void loadOverview();
  }, [loadOverview]);

  const effectiveAmount =
    customAmount.trim() !== '' ? Number(customAmount) : selectedPreset.amountIdr;

  const handleSubmitTopup = async (e: FormEvent) => {
    e.preventDefault();
    setBanner(null);
    if (!Number.isInteger(effectiveAmount) || effectiveAmount < 5000) {
      setBanner({ type: 'error', text: 'Nominal pembayaran QRIS minimal Rp 5.000.' });
      return;
    }

    setSubmittingTopup(true);
    try {
      const res = await fetch('/api/customer/topups', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          packageName:
            customAmount.trim() !== '' ? 'Top Up Custom QRIS' : selectedPreset.name,
          amountIdr: effectiveAmount,
          senderName: senderName.trim() || null,
          notes: topupNotes.trim() || null,
        }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(json.error ?? 'Gagal mengirim konfirmasi pembayaran.');

      setCustomAmount('');
      setSenderName('');
      setTopupNotes('');
      setBanner({
        type: 'success',
        text: 'Konfirmasi pembayaran QRIS terkirim! Kuota Anda akan aktif setelah diverifikasi.',
      });
      await loadOverview();
    } catch (err) {
      setBanner({
        type: 'error',
        text: err instanceof Error ? err.message : 'Gagal mengirim konfirmasi.',
      });
    } finally {
      setSubmittingTopup(false);
    }
  };

  const handleCreateKey = async (e: FormEvent) => {
    e.preventDefault();
    setBanner(null);
    if (!newKeyName.trim()) {
      setBanner({ type: 'error', text: 'Masukkan nama label untuk API key Anda.' });
      return;
    }

    setCreatingKey(true);
    try {
      const res = await fetch('/api/customer/keys', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ name: newKeyName.trim() }),
      });
      const json = (await res.json()) as { rawKey?: string; error?: string };
      if (!res.ok || !json.rawKey) {
        throw new Error(json.error ?? 'Gagal membuat API key.');
      }
      setLastCreatedKey(json.rawKey);
      setCreatedKeyModal({ name: newKeyName.trim(), rawKey: json.rawKey });
      setNewKeyName('');
      await loadOverview();
    } catch (err) {
      setBanner({
        type: 'error',
        text: err instanceof Error ? err.message : 'Gagal membuat API key.',
      });
    } finally {
      setCreatingKey(false);
    }
  };

  const handleToggleKey = async (item: PublicApiKey) => {
    const res = await fetch(`/api/customer/keys/${item.id}`, {
      method: 'PATCH',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ isActive: !item.is_active }),
    });
    if (res.ok) await loadOverview();
  };

  const handleRegenerateKey = async (item: PublicApiKey) => {
    if (!window.confirm(`Buat ulang secret key untuk "${item.name}"? Key lama akan berhenti berfungsi.`)) {
      return;
    }
    const res = await fetch(`/api/customer/keys/${item.id}`, {
      method: 'PATCH',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ action: 'regenerate' }),
    });
    const json = (await res.json()) as { rawKey?: string };
    if (res.ok && json.rawKey) {
      setLastCreatedKey(json.rawKey);
      setCreatedKeyModal({ name: item.name, rawKey: json.rawKey });
      await loadOverview();
    }
  };

  const handleDeleteKey = async (item: PublicApiKey) => {
    if (!window.confirm(`Hapus API key "${item.name}"?`)) return;
    const res = await fetch(`/api/customer/keys/${item.id}`, { method: 'DELETE' });
    if (res.ok) await loadOverview();
  };

  const handleLogout = async () => {
    await fetch('/api/auth/logout', { method: 'POST' });
    router.push('/login');
    router.refresh();
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <Navbar
        active="customer"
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

      <main className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:space-y-8 sm:px-6 sm:py-8">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              Halo, {customer?.name ?? 'Developer'}
            </h1>
            <p className="mt-1 text-xs text-slate-600 sm:text-sm">
              {customer?.email ? `${customer.email} · ` : ''}Kelola saldo <strong>Ray-Point (RP)</strong>, API key <code className="font-mono text-xs text-slate-800">ray-...</code>, dan panduan pemasangan instan.
            </p>
          </div>

          <a
            href="#api-keys"
            className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-2xs transition-colors hover:bg-blue-700 sm:w-auto"
          >
            <Plus className="h-4 w-4" />
            Buat API Key
          </a>
        </div>

        {/* Highlight Announcement Banner */}
        {showDashNotice && (
          <div className="flex flex-col gap-3 rounded-2xl border border-indigo-200 bg-indigo-50/70 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white text-indigo-600 shadow-2xs ring-1 ring-indigo-100">
                <Cpu className="h-4 w-4" />
              </span>
              <div className="min-w-0">
                <div className="text-sm font-semibold text-slate-900">
                  79+ Model AI Aktif &amp; Top Up Ray-Point (RP) 1:1
                </div>
                <p className="mt-0.5 text-xs leading-5 text-slate-600">
                  Sudah mendukung Claude 5.5, GPT-6.2, Gemini 4, DeepSeek V4.1, Qwen3, Kimi, dan GLM lewat satu key <code className="font-mono text-slate-800">ray-...</code>.
                </p>
              </div>
            </div>

            <div className="flex shrink-0 items-center justify-between gap-2 sm:justify-end">
              <Link
                href="/#models"
                className="inline-flex items-center gap-1 rounded-lg bg-white px-3 py-1.5 text-xs font-semibold text-indigo-700 ring-1 ring-indigo-200 hover:bg-indigo-50"
              >
                Lihat model →
              </Link>
              <button
                type="button"
                onClick={() => setShowDashNotice(false)}
                aria-label="Tutup banner pengumuman"
                className="rounded-lg p-1.5 text-slate-500 hover:bg-white/80 hover:text-slate-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}

        {/* Balance Gradient Card + Quick Stats & Shortcuts */}
        <section className="grid gap-4 lg:grid-cols-12">
          <div className="flex flex-col justify-between rounded-2xl bg-linear-to-br from-blue-600 via-indigo-600 to-violet-700 p-5 text-white shadow-sm lg:col-span-5">
            <div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-blue-100">Saldo Ray-Point</span>
                <div className="flex items-center gap-2">
                  <span className="inline-flex items-center gap-1 rounded-full bg-white/15 px-2 py-0.5 text-[10px] font-bold tracking-wide text-white">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-300" />
                    LIVE
                  </span>
                  <button
                    type="button"
                    onClick={() => void loadOverview()}
                    aria-label="Muat ulang saldo"
                    className="rounded-lg p-1 text-blue-100 hover:bg-white/10 hover:text-white"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              <div className="mt-3 flex items-center gap-3">
                <RayPointCoin size="lg" />
                <div>
                  <div className="text-2xl font-bold tracking-tight sm:text-3xl">
                    {formatRayPoints(customer?.balance_idr ?? 0)}
                  </div>
                  <div className="mt-0.5 text-xs text-blue-100">
                    ≈ {formatIdr(customer?.balance_idr ?? 0)} (1 RP = Rp 1)
                  </div>
                </div>
              </div>
            </div>

            <div className="mt-5 grid grid-cols-2 gap-2.5">
              <a
                href="#topup-qris"
                className="inline-flex items-center justify-center rounded-xl bg-white px-3.5 py-2 text-xs font-bold text-indigo-700 shadow-2xs transition-colors hover:bg-blue-50 sm:text-sm"
              >
                Top up QRIS
              </a>
              <a
                href="#tutorial-integrasi"
                className="inline-flex items-center justify-center rounded-xl bg-white/15 px-3.5 py-2 text-xs font-semibold text-white ring-1 ring-white/20 transition-colors hover:bg-white/25 sm:text-sm"
              >
                Tutorial Pasang
              </a>
            </div>
          </div>

          <div className="space-y-3 lg:col-span-7">
            <div className="grid grid-cols-3 gap-2.5 sm:gap-3">
              <div className="rounded-2xl border border-slate-200 bg-white p-3.5 sm:p-4">
                <div className="text-[11px] font-medium text-slate-500">API KEY AKTIF</div>
                <div className="mt-1.5 text-lg font-bold text-slate-900 sm:text-2xl">
                  {dashboardStats.activeKeys} / {keys.length}
                </div>
                <div className="mt-0.5 text-[11px] text-slate-400">Siap dipakai</div>
              </div>
              <div className="rounded-2xl border border-slate-200 bg-white p-3.5 sm:p-4">
                <div className="text-[11px] font-medium text-slate-500">TOTAL REQUEST</div>
                <div className="mt-1.5 text-lg font-bold text-slate-900 sm:text-2xl">
                  {formatCompactNumber(dashboardStats.totalRequests)}
                </div>
                <div className="mt-0.5 text-[11px] text-slate-400">Tercatat</div>
              </div>
              <div className="rounded-2xl border border-slate-200 bg-white p-3.5 sm:p-4">
                <div className="text-[11px] font-medium text-slate-500">VOLUME TOKEN</div>
                <div className="mt-1.5 text-lg font-bold text-slate-900 sm:text-2xl">
                  {formatCompactNumber(dashboardStats.totalTokens)}
                </div>
                <div className="mt-0.5 text-[11px] text-slate-400">In + Output</div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              <Link
                href="/store"
                className="flex flex-col items-center justify-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50/60 p-3 text-center transition-colors hover:border-indigo-300 hover:bg-indigo-100/60"
              >
                <Store className="h-4 w-4 text-indigo-600" />
                <span className="text-xs font-semibold text-indigo-900">Marketplace</span>
              </Link>
              <a
                href="#tutorial-integrasi"
                className="flex flex-col items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white p-3 text-center transition-colors hover:border-blue-300 hover:bg-blue-50/40"
              >
                <BookOpen className="h-4 w-4 text-blue-600" />
                <span className="text-xs font-medium text-slate-700">Tutorial Pasang</span>
              </a>
              <Link
                href="/cek-invoice"
                className="flex flex-col items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white p-3 text-center transition-colors hover:border-blue-300 hover:bg-blue-50/40"
              >
                <Search className="h-4 w-4 text-slate-700" />
                <span className="text-xs font-medium text-slate-700">Cek Invoice</span>
              </Link>
              <Link
                href="/status"
                className="flex flex-col items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white p-3 text-center transition-colors hover:border-blue-300 hover:bg-blue-50/40"
              >
                <Activity className="h-4 w-4 text-emerald-600" />
                <span className="text-xs font-medium text-slate-700">Status Layanan</span>
              </Link>
            </div>

            {showAgenticTip && (
              <div className="flex items-start justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50/80 px-4 py-3 text-xs text-amber-900">
                <div>
                  <div className="font-semibold">Pakai tool agentic (OpenCode, Cursor, Cline)?</div>
                  <p className="mt-0.5 leading-5 text-amber-800">
                    Set timeout minimal <strong>300 detik</strong> dan aktifkan <strong>stream SSE</strong> agar respons coding panjang tidak terputus di tengah jalan.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowAgenticTip(false)}
                  aria-label="Tutup tips agentic"
                  className="shrink-0 rounded p-1 text-amber-700 hover:bg-amber-100"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            )}
          </div>
        </section>

        {banner && (
          <div
            role="alert"
            className={`flex items-center justify-between rounded-xl border px-4 py-3 text-sm ${
              banner.type === 'success'
                ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                : 'border-red-200 bg-red-50 text-red-700'
            }`}
          >
            <span>{banner.text}</span>
            <button
              type="button"
              onClick={() => setBanner(null)}
              className="text-xs font-semibold underline"
            >
              Tutup
            </button>
          </div>
        )}

        {/* 3-Step Guide Cards */}
        <section className="grid gap-3 sm:grid-cols-3 sm:gap-4">
          <a
            href="#topup-qris"
            className="rounded-2xl border border-slate-200 bg-white p-4 transition-colors hover:border-blue-300 hover:bg-blue-50/30 sm:p-5"
          >
            <span className="inline-flex rounded-md bg-blue-50 px-2.5 py-1 text-xs font-semibold text-blue-700">
              Langkah 1
            </span>
            <h2 className="mt-3 text-sm font-semibold text-slate-900">Top Up QRIS → Dapat Ray-Point</h2>
            <p className="mt-1 text-xs leading-5 text-slate-600">
              Pilih nominal paket RP, scan QRIS di bawah, lalu kirim konfirmasi untuk menambah saldo Ray-Point Anda.
            </p>
          </a>
          <a
            href="#api-keys"
            className="rounded-2xl border border-slate-200 bg-white p-4 transition-colors hover:border-blue-300 hover:bg-blue-50/30 sm:p-5"
          >
            <span className="inline-flex rounded-md bg-blue-50 px-2.5 py-1 text-xs font-semibold text-blue-700">
              Langkah 2
            </span>
            <h2 className="mt-3 text-sm font-semibold text-slate-900">Buat API Key ray-...</h2>
            <p className="mt-1 text-xs leading-5 text-slate-600">
              Generate API key pribadi Anda dan simpan kodenya di tempat aman.
            </p>
          </a>
          <a
            href="#tutorial-integrasi"
            className="rounded-2xl border border-slate-200 bg-white p-4 transition-colors hover:border-blue-300 hover:bg-blue-50/30 sm:p-5"
          >
            <span className="inline-flex rounded-md bg-blue-50 px-2.5 py-1 text-xs font-semibold text-blue-700">
              Langkah 3
            </span>
            <h2 className="mt-3 text-sm font-semibold text-slate-900">Ikuti Tutorial Pemasangan</h2>
            <p className="mt-1 text-xs leading-5 text-slate-600">
              Lihat lokasi file persis &amp; jenis kode untuk OpenCode, Cursor/Cline, <code className="font-mono">.env</code>, Python, atau Node.js.
            </p>
          </a>
        </section>

        {/* Langkah 1: QRIS Payment Section */}
        <section id="topup-qris" className="grid scroll-mt-20 gap-6 rounded-2xl border border-slate-200 bg-white p-4 sm:p-6 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-5">
            <div className="flex items-center gap-2">
              <QrCode className="h-5 w-5 text-blue-600" />
              <h2 className="text-lg font-semibold text-slate-900">
                Pembayaran Kuota QRIS
              </h2>
            </div>
            <p className="text-xs leading-5 text-slate-600">
              Scan kode QRIS resmi di bawah ini menggunakan aplikasi e-wallet atau mobile banking apa pun (GoPay, OVO, DANA, ShopeePay, BCA, Mandiri, BRI, dll).
            </p>
            <div className="overflow-hidden rounded-xl border border-slate-200 bg-slate-50 p-3">
              <Image
                src="/images/qris-raystore.jpg"
                alt="QRIS Pembayaran Ray AI - raystore, Service"
                width={420}
                height={560}
                className="mx-auto h-auto w-full max-w-[260px] rounded-lg object-contain sm:max-w-[300px]"
              />
            </div>
          </div>

          <div className="space-y-5 lg:col-span-7">
            <form onSubmit={handleSubmitTopup} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-700">
                  Pilih Paket Kuota
                </label>
                <div className="mt-2 grid gap-2.5 sm:grid-cols-2">
                  {TOPUP_PACKAGES.map((pkg) => {
                    const active =
                      customAmount.trim() === '' && selectedPreset.id === pkg.id;
                    return (
                      <button
                        key={pkg.id}
                        type="button"
                        onClick={() => {
                          setSelectedPreset(pkg);
                          setCustomAmount('');
                        }}
                        className={`rounded-xl border p-3.5 text-left transition-colors ${
                          active
                            ? 'border-blue-600 bg-blue-50/70 ring-1 ring-blue-600'
                            : 'border-slate-200 bg-white hover:bg-slate-50'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-900">
                            <RayPointCoin size="xs" />
                            {pkg.name}
                          </span>
                          <span className="shrink-0 font-mono text-xs font-bold text-blue-700">
                            {formatIdr(pkg.amountIdr)}
                          </span>
                        </div>
                        <p className="mt-1 text-xs text-slate-500">{pkg.tagline}</p>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-sm font-medium text-slate-700">
                    Nominal Lain (opsional, min. Rp 5.000)
                  </label>
                  <input
                    type="number"
                    min={5000}
                    step={1000}
                    value={customAmount}
                    onChange={(e) => setCustomAmount(e.target.value)}
                    placeholder={`Default: ${selectedPreset.amountIdr}`}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:ring-2 focus:ring-blue-100 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700">
                    Nama Pengirim / E-Wallet
                  </label>
                  <input
                    type="text"
                    required
                    value={senderName}
                    onChange={(e) => setSenderName(e.target.value)}
                    placeholder="Contoh: Budi — BCA / GoPay"
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:ring-2 focus:ring-blue-100 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700">
                  Catatan / Referensi Transfer (opsional)
                </label>
                <input
                  type="text"
                  value={topupNotes}
                  onChange={(e) => setTopupNotes(e.target.value)}
                  placeholder="Jam transfer atau kontak WhatsApp Anda"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:ring-2 focus:ring-blue-100 focus:outline-none"
                />
              </div>

              <button
                type="submit"
                disabled={submittingTopup}
                className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60 sm:w-auto"
              >
                <RayPointCoin size="xs" />
                {submittingTopup
                  ? 'Mengirim Konfirmasi...'
                  : `Top Up ${formatRayPoints(effectiveAmount || 0)} (${formatIdr(effectiveAmount || 0)})`}
              </button>
            </form>

            <div className="border-t border-slate-200 pt-4">
              <h3 className="text-sm font-semibold text-slate-900">Riwayat Top Up QRIS</h3>
              <div className="mt-2.5 space-y-2">
                {topups.length === 0 ? (
                  <p className="text-xs text-slate-500">Belum ada riwayat pembayaran.</p>
                ) : (
                  topups.map((t) => (
                    <div
                      key={t.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs"
                    >
                      <div>
                        <span className="font-semibold text-slate-900">{t.package_name}</span>
                        <span className="mx-1.5 text-slate-400">·</span>
                        <span className="font-mono font-semibold text-slate-800">
                          {formatIdr(t.amount_idr)}
                        </span>
                        {t.sender_name && (
                          <div className="text-[11px] text-slate-500">
                            Pengirim: {t.sender_name}
                          </div>
                        )}
                      </div>
                      <span
                        className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 font-medium ${
                          t.status === 'approved'
                            ? 'bg-emerald-50 text-emerald-700'
                            : t.status === 'rejected'
                              ? 'bg-red-50 text-red-700'
                              : 'bg-amber-50 text-amber-800'
                        }`}
                      >
                        {t.status === 'approved' ? (
                          <CheckCircle2 className="h-3.5 w-3.5" />
                        ) : t.status === 'rejected' ? (
                          <XCircle className="h-3.5 w-3.5" />
                        ) : (
                          <Clock className="h-3.5 w-3.5" />
                        )}
                        {t.status === 'approved'
                          ? 'Disetujui'
                          : t.status === 'rejected'
                            ? 'Ditolak'
                            : 'Menunggu Konfirmasi'}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </section>

        {/* Langkah 2: Customer API Keys */}
        <section id="api-keys" className="scroll-mt-20 rounded-2xl border border-slate-200 bg-white p-4 sm:p-6">
          <div className="flex flex-col gap-4 border-b border-slate-200 pb-5 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="flex items-center gap-2 text-lg font-semibold text-slate-900">
                <KeyRound className="h-5 w-5 text-blue-600" />
                API Key Ray AI Anda
              </h2>
              <p className="mt-1 text-xs text-slate-500">
                Buat API key baru untuk tiap perangkat atau proyek Anda.
              </p>
            </div>

            <form onSubmit={handleCreateKey} className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row">
              <input
                type="text"
                value={newKeyName}
                onChange={(e) => setNewKeyName(e.target.value)}
                placeholder="Nama key (mis. Laptop OpenCode)"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:ring-2 focus:ring-blue-100 focus:outline-none sm:w-60"
              />
              <button
                type="submit"
                disabled={creatingKey}
                className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
              >
                <Plus className="h-4 w-4" />
                {creatingKey ? 'Membuat...' : 'Buat Key'}
              </button>
            </form>
          </div>

          {/* Mobile API Keys Card List */}
          <div className="mt-4 space-y-3 md:hidden">
            {loading ? (
              <div className="py-6 text-center text-sm text-slate-500">
                Memuat API key Anda...
              </div>
            ) : keys.length === 0 ? (
              <div className="py-6 text-center text-sm text-slate-500">
                Anda belum memiliki API key. Masukkan nama key di atas lalu klik &ldquo;Buat Key&rdquo;.
              </div>
            ) : (
              keys.map((item) => {
                const status = deriveKeyStatus(item);
                const badge = KEY_STATUS_BADGE[status];
                const reqProg = formatQuotaProgress(item.used_requests, item.max_requests);
                const tokProg = formatQuotaProgress(item.used_total_tokens, item.max_tokens);

                return (
                  <div
                    key={item.id}
                    className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="font-semibold text-slate-900">{item.name}</div>
                        <div className="truncate font-mono text-xs text-slate-500">
                          {item.key_prefix}
                        </div>
                      </div>
                      <span
                        className={`inline-flex shrink-0 rounded-md border px-2 py-0.5 text-xs font-medium ${badge.className}`}
                      >
                        {badge.label}
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-2 text-xs">
                      <div className="rounded-lg bg-white p-2.5 ring-1 ring-slate-200/70">
                        <div className="text-[10px] font-medium text-slate-500">Request</div>
                        <div className="mt-0.5 font-mono font-semibold text-slate-800">
                          {reqProg.label}
                        </div>
                      </div>
                      <div className="rounded-lg bg-white p-2.5 ring-1 ring-slate-200/70">
                        <div className="text-[10px] font-medium text-slate-500">Token</div>
                        <div className="mt-0.5 font-mono font-semibold text-slate-800">
                          {tokProg.label}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => handleToggleKey(item)}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
                      >
                        <Power className="h-3.5 w-3.5" />
                        {item.is_active ? 'Nonaktifkan' : 'Aktifkan'}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleRegenerateKey(item)}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
                      >
                        <RefreshCw className="h-3.5 w-3.5" />
                        Regen
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteKey(item)}
                        aria-label="Hapus key"
                        className="inline-flex items-center rounded-lg border border-red-200 bg-white p-1.5 text-red-600 hover:bg-red-50"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          <div className="mt-4 hidden overflow-x-auto md:block">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-600">
                <tr>
                  <th className="px-4 py-3">Nama Key</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Pemakaian Request</th>
                  <th className="px-4 py-3">Pemakaian Token</th>
                  <th className="px-4 py-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {loading ? (
                  <tr>
                    <td colSpan={5} className="px-4 py-8 text-center text-sm text-slate-500">
                      Memuat API key Anda...
                    </td>
                  </tr>
                ) : keys.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-4 py-8 text-center text-sm text-slate-500">
                      Anda belum memiliki API key. Masukkan nama key di atas lalu klik &ldquo;Buat Key&rdquo;.
                    </td>
                  </tr>
                ) : (
                  keys.map((item) => {
                    const status = deriveKeyStatus(item);
                    const badge = KEY_STATUS_BADGE[status];
                    const reqProg = formatQuotaProgress(item.used_requests, item.max_requests);
                    const tokProg = formatQuotaProgress(item.used_total_tokens, item.max_tokens);

                    return (
                      <tr key={item.id} className="hover:bg-slate-50/70">
                        <td className="px-4 py-3">
                          <div className="font-semibold text-slate-900">{item.name}</div>
                          <div className="font-mono text-xs text-slate-500">{item.key_prefix}</div>
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className={`inline-flex rounded-md border px-2 py-0.5 text-xs font-medium ${badge.className}`}
                          >
                            {badge.label}
                          </span>
                        </td>
                        <td className="px-4 py-3 font-mono text-xs text-slate-700">
                          {reqProg.label} ({formatCompactNumber(item.used_requests)} req)
                        </td>
                        <td className="px-4 py-3 font-mono text-xs text-slate-700">
                          {tokProg.label}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => handleToggleKey(item)}
                              title={item.is_active ? 'Nonaktifkan' : 'Aktifkan'}
                              className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-100"
                            >
                              <Power className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleRegenerateKey(item)}
                              title="Buat ulang secret key"
                              className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-100"
                            >
                              <RefreshCw className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteKey(item)}
                              title="Hapus key"
                              className="rounded-lg border border-red-200 p-1.5 text-red-600 hover:bg-red-50"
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

        {/* Langkah 3: Tutorial Sesi Pemasangan Interaktif */}
        <section id="tutorial-integrasi" className="scroll-mt-20 rounded-2xl border border-slate-200 bg-white p-4 sm:p-6">
          <div className="mb-5">
            <span className="inline-flex rounded-md bg-blue-50 px-2.5 py-1 text-xs font-semibold text-blue-700">
              Tutorial Pemasangan Setelah Buat API Key
            </span>
            <h2 className="mt-2.5 text-lg font-semibold text-slate-900 sm:text-xl">
              Taruh di Mana &amp; Jenis Kode Apa yang Dipakai?
            </h2>
            <p className="mt-1 text-xs leading-5 text-slate-600 sm:text-sm">
              Pilih aplikasi atau bahasa pemrograman yang Anda gunakan di bawah ini untuk melihat lokasi file persisnya, format kode yang sesuai, dan menyalin konfigurasi siap jalan untuk layanan Ray AI.
            </p>
          </div>
          <CustomerIntegrationTutorial
            initialOrigin={initialOrigin}
            activeRawKey={lastCreatedKey}
          />
        </section>
      </main>

      {createdKeyModal && (
        <CreatedKeyModal
          keyName={createdKeyModal.name}
          rawKey={createdKeyModal.rawKey}
          baseUrl={`${initialOrigin.replace(/\/+$/, '')}/v1`}
          onOpenTutorial={() => {
            setCreatedKeyModal(null);
            document
              .getElementById('tutorial-integrasi')
              ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
          }}
          onClose={() => setCreatedKeyModal(null)}
        />
      )}
    </div>
  );
}
