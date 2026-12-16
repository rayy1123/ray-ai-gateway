'use client';

import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  Check,
  Database,
  Flame,
  Package,
  Pencil,
  Plus,
  Send,
  ShieldAlert,
  Store,
  Trash2,
  X,
} from 'lucide-react';
import {
  DEFAULT_STORE_PRODUCTS,
  STORE_CATEGORIES,
  applyStoreMarkup100,
  formatRupiah,
  type StoreCategory,
  type StoreProduct,
  type StoreTheme,
} from '@/lib/store-catalog';
import type { StoreOrderRow, StoreOrderStatus } from '@/lib/supabase';

const ORDER_STATUS_BADGE: Record<StoreOrderStatus, { label: string; className: string }> = {
  awaiting_verification: {
    label: 'Pending QRIS',
    className: 'bg-amber-50 text-amber-800 border-amber-200',
  },
  processing: {
    label: 'Diproses',
    className: 'bg-blue-50 text-blue-700 border-blue-200',
  },
  delivered: {
    label: 'Dikirim',
    className: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  },
  rejected: {
    label: 'Ditolak',
    className: 'bg-red-50 text-red-700 border-red-200',
  },
  warranty_requested: {
    label: 'Klaim Garansi',
    className: 'bg-rose-50 text-rose-700 border-rose-200',
  },
  warranty_resolved: {
    label: 'Garansi Selesai',
    className: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  },
};

const STORE_THEMES: StoreTheme[] = [
  'emerald',
  'blue',
  'indigo',
  'violet',
  'rose',
  'amber',
  'cyan',
  'slate',
];

export function AdminSellerPanel() {
  const [subTab, setSubTab] = useState<'orders' | 'catalog'>('orders');
  const [orders, setOrders] = useState<StoreOrderRow[]>([]);
  const [orderSummary, setOrderSummary] = useState({
    totalCount: 0,
    pendingCount: 0,
    warrantyCount: 0,
    deliveredCount: 0,
    totalRevenueIdr: 0,
  });
  const [products, setProducts] = useState<StoreProduct[]>([]);
  const [fromDatabase, setFromDatabase] = useState(false);
  const [loading, setLoading] = useState(true);
  const [banner, setBanner] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [orderFilter, setOrderFilter] = useState<'all' | 'pending' | 'warranty' | 'delivered'>(
    'all'
  );

  // Delivery modal state
  const [deliverModal, setDeliverModal] = useState<StoreOrderRow | null>(null);
  const [deliveryPayload, setDeliveryPayload] = useState('');
  const [adminNote, setAdminNote] = useState('');
  const [savingOrder, setSavingOrder] = useState(false);

  // Product modal state
  const [productModal, setProductModal] = useState<{
    open: boolean;
    mode: 'create' | 'edit';
    target?: StoreProduct | null;
  }>({ open: false, mode: 'create', target: null });
  const [pTitle, setPTitle] = useState('');
  const [pCategory, setPCategory] = useState<StoreCategory>('AI Chat & Akun');
  const [pBasePrice, setPBasePrice] = useState('35000');
  const [pSellPrice, setPSellPrice] = useState('70000');
  const [pCompareAt, setPCompareAt] = useState('');
  const [pStock, setPStock] = useState('20');
  const [pBadge, setPBadge] = useState('Instan');
  const [pDeliveryEstimate, setPDeliveryEstimate] = useState('Instan ± 1 mnt kirim');
  const [pWarrantyDays, setPWarrantyDays] = useState('30');
  const [pCustomerInput, setPCustomerInput] = useState('');
  const [pDescription, setPDescription] = useState('');
  const [pTheme, setPTheme] = useState<StoreTheme>('blue');
  const [pFlashSale, setPFlashSale] = useState(false);
  const [savingProduct, setSavingProduct] = useState(false);
  const [seeding, setSeeding] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [ordersRes, productsRes] = await Promise.all([
        fetch('/api/admin/store/orders', { cache: 'no-store' }),
        fetch('/api/admin/store/products', { cache: 'no-store' }),
      ]);
      if (ordersRes.ok) {
        const oj = (await ordersRes.json()) as {
          orders?: StoreOrderRow[];
          summary?: typeof orderSummary;
        };
        setOrders(oj.orders ?? []);
        if (oj.summary) setOrderSummary(oj.summary);
      }
      if (productsRes.ok) {
        const pj = (await productsRes.json()) as {
          products?: StoreProduct[];
          fromDatabase?: boolean;
        };
        setProducts(pj.products ?? []);
        setFromDatabase(Boolean(pj.fromDatabase));
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const filteredOrders = useMemo(() => {
    if (orderFilter === 'pending') {
      return orders.filter(
        (o) => o.status === 'awaiting_verification' || o.status === 'processing'
      );
    }
    if (orderFilter === 'warranty') {
      return orders.filter((o) => o.status === 'warranty_requested');
    }
    if (orderFilter === 'delivered') {
      return orders.filter(
        (o) => o.status === 'delivered' || o.status === 'warranty_resolved'
      );
    }
    return orders;
  }, [orders, orderFilter]);

  const handleSeedDefaults = async () => {
    setSeeding(true);
    setBanner(null);
    try {
      const res = await fetch('/api/admin/store/products', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ action: 'seed_defaults' }),
      });
      const json = (await res.json()) as { importedCount?: number; error?: string };
      if (!res.ok) {
        setBanner({ type: 'error', text: json.error ?? 'Gagal mengimpor katalog default.' });
        return;
      }
      setBanner({
        type: 'success',
        text: `${json.importedCount ?? 39} produk default (+100%) berhasil disimpan ke database!`,
      });
      await loadData();
    } finally {
      setSeeding(false);
    }
  };

  const openDeliverModal = (order: StoreOrderRow) => {
    setDeliverModal(order);
    setDeliveryPayload(order.delivery_payload ?? '');
    setAdminNote(order.admin_note ?? '');
  };

  const handleDeliverOrder = async (e: FormEvent) => {
    e.preventDefault();
    if (!deliverModal) return;
    setSavingOrder(true);
    setBanner(null);

    const targetStatus: StoreOrderStatus =
      deliverModal.status === 'warranty_requested' ? 'warranty_resolved' : 'delivered';

    try {
      const res = await fetch(`/api/admin/store/orders/${deliverModal.id}`, {
        method: 'PATCH',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          status: targetStatus,
          deliveryPayload,
          adminNote,
        }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        setBanner({ type: 'error', text: json.error ?? 'Gagal mengirim pesanan.' });
        return;
      }
      setDeliverModal(null);
      setBanner({
        type: 'success',
        text: `Invoice ${deliverModal.invoice_code} berhasil ditandai ${
          targetStatus === 'warranty_resolved' ? 'Garansi Selesai' : 'Dikirim'
        }.`,
      });
      await loadData();
    } finally {
      setSavingOrder(false);
    }
  };

  const handleRejectOrder = async (order: StoreOrderRow) => {
    const reason = window.prompt(
      `Tolak pembayaran QRIS untuk ${order.invoice_code}? Tulis alasan singkat:`,
      'Dana QRIS belum terlihat masuk ke rekening.'
    );
    if (reason === null) return;
    const res = await fetch(`/api/admin/store/orders/${order.id}`, {
      method: 'PATCH',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ status: 'rejected', adminNote: reason }),
    });
    if (res.ok) {
      await loadData();
    }
  };

  const openCreateProduct = () => {
    setProductModal({ open: true, mode: 'create', target: null });
    setPTitle('');
    setPCategory('AI Chat & Akun');
    setPBasePrice('35000');
    setPSellPrice('70000');
    setPCompareAt('');
    setPStock('20');
    setPBadge('Instan');
    setPDeliveryEstimate('Instan ± 1 mnt kirim');
    setPWarrantyDays('30');
    setPCustomerInput('');
    setPDescription('');
    setPTheme('blue');
    setPFlashSale(false);
  };

  const openEditProduct = (prod: StoreProduct) => {
    setProductModal({ open: true, mode: 'edit', target: prod });
    setPTitle(prod.title);
    setPCategory(prod.category);
    setPBasePrice(String(prod.basePriceIdr));
    setPSellPrice(String(prod.sellPriceIdr));
    setPCompareAt(prod.compareAtIdr ? String(prod.compareAtIdr) : '');
    setPStock(String(prod.stock));
    setPBadge(prod.badge ?? '');
    setPDeliveryEstimate(prod.deliveryEstimate);
    setPWarrantyDays(String(prod.warrantyDays));
    setPCustomerInput(prod.requiresCustomerInput ?? '');
    setPDescription(prod.description);
    setPTheme(prod.theme);
    setPFlashSale(prod.isFlashSale);
  };

  const handleSaveProduct = async (e: FormEvent) => {
    e.preventDefault();
    setSavingProduct(true);
    setBanner(null);

    const payload = {
      title: pTitle,
      category: pCategory,
      basePriceIdr: Number(pBasePrice) || 0,
      sellPriceIdr: Number(pSellPrice) || 0,
      compareAtIdr: pCompareAt.trim() ? Number(pCompareAt) : null,
      stock: Number(pStock) || 0,
      badge: pBadge.trim() || null,
      deliveryEstimate: pDeliveryEstimate.trim() || 'Instan ± 1 mnt kirim',
      warrantyDays: Number(pWarrantyDays) || 0,
      requiresCustomerInput: pCustomerInput.trim() || null,
      description: pDescription.trim() || pTitle,
      theme: pTheme,
      isFlashSale: pFlashSale,
    };

    try {
      const url =
        productModal.mode === 'edit' && productModal.target
          ? `/api/admin/store/products/${productModal.target.id}`
          : '/api/admin/store/products';
      const res = await fetch(url, {
        method: productModal.mode === 'edit' ? 'PATCH' : 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        setBanner({ type: 'error', text: json.error ?? 'Gagal menyimpan produk.' });
        return;
      }
      setProductModal({ open: false, mode: 'create', target: null });
      setBanner({ type: 'success', text: 'Produk marketplace berhasil disimpan.' });
      await loadData();
    } finally {
      setSavingProduct(false);
    }
  };

  const handleToggleProductField = async (
    prod: StoreProduct,
    field: 'isActive' | 'isFlashSale'
  ) => {
    if (!fromDatabase) {
      setBanner({
        type: 'error',
        text: `Klik "Sinkronkan ${DEFAULT_STORE_PRODUCTS.length} Produk Default (+100%)" dulu agar perubahan tersimpan di Supabase.`,
      });
      return;
    }
    const res = await fetch(`/api/admin/store/products/${prod.id}`, {
      method: 'PATCH',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ [field]: !prod[field] }),
    });
    if (res.ok) await loadData();
  };

  const handleDeleteProduct = async (prod: StoreProduct) => {
    if (!fromDatabase) return;
    if (!window.confirm(`Hapus produk "${prod.title}" dari katalog store?`)) return;
    const res = await fetch(`/api/admin/store/products/${prod.id}`, { method: 'DELETE' });
    if (res.ok) await loadData();
  };

  return (
    <div className="space-y-6">
      {/* KPI Summary Cards */}
      <section className="grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <div className="text-xs font-medium text-slate-500">Order QRIS Pending</div>
          <div className="mt-1.5 text-2xl font-bold text-amber-600">
            {orderSummary.pendingCount}
          </div>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <div className="text-xs font-medium text-slate-500">Klaim Garansi</div>
          <div className="mt-1.5 text-2xl font-bold text-rose-600">
            {orderSummary.warrantyCount}
          </div>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <div className="text-xs font-medium text-slate-500">Order Selesai</div>
          <div className="mt-1.5 text-2xl font-bold text-emerald-700">
            {orderSummary.deliveredCount}
          </div>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <div className="text-xs font-medium text-slate-500">Omzet Terkirim</div>
          <div className="mt-1.5 text-lg font-bold text-slate-900 sm:text-xl">
            {formatRupiah(orderSummary.totalRevenueIdr)}
          </div>
        </div>
      </section>

      {banner && (
        <div
          role="alert"
          className={`flex items-center justify-between gap-2 rounded-xl border px-4 py-3 text-xs sm:text-sm ${
            banner.type === 'success'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
              : 'border-red-200 bg-red-50 text-red-700'
          }`}
        >
          <span>{banner.text}</span>
          <button
            type="button"
            onClick={() => setBanner(null)}
            className="shrink-0 font-semibold underline"
          >
            Tutup
          </button>
        </div>
      )}

      {/* Sub-tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setSubTab('orders')}
            className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold sm:text-sm ${
              subTab === 'orders'
                ? 'bg-blue-600 text-white'
                : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            <Package className="h-4 w-4" />
            Pesanan &amp; Kirim Produk ({orders.length})
          </button>
          <button
            type="button"
            onClick={() => setSubTab('catalog')}
            className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold sm:text-sm ${
              subTab === 'catalog'
                ? 'bg-blue-600 text-white'
                : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            <Store className="h-4 w-4" />
            Katalog Produk &amp; Harga ({products.length})
          </button>
        </div>

        {subTab === 'catalog' && (
          <div className="flex flex-wrap gap-2">
            {(!fromDatabase || products.length < DEFAULT_STORE_PRODUCTS.length) && (
              <button
                type="button"
                disabled={seeding}
                onClick={handleSeedDefaults}
                className="inline-flex items-center gap-1.5 rounded-xl border border-blue-200 bg-blue-50 px-3.5 py-2 text-xs font-semibold text-blue-700 hover:bg-blue-100 disabled:opacity-60"
              >
                <Database className="h-4 w-4" />
                {seeding
                  ? 'Menyinkronkan...'
                  : `Sinkronkan ${DEFAULT_STORE_PRODUCTS.length} Produk Default (+100%)`}
              </button>
            )}
            <button
              type="button"
              onClick={openCreateProduct}
              className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800"
            >
              <Plus className="h-4 w-4" />
              Tambah Produk Baru
            </button>
          </div>
        )}
      </div>

      {/* Sub-tab 1: Orders & QRIS Fulfillment */}
      {subTab === 'orders' && (
        <section className="rounded-2xl border border-slate-200 bg-white">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-4 py-3.5 sm:px-5">
            <div>
              <h3 className="text-sm font-semibold text-slate-900 sm:text-base">
                Antrean Pesanan QRIS &amp; Pengiriman
              </h3>
              <p className="text-xs text-slate-500">
                Verifikasi transfer QRIS masuk lalu kirim detail akun/invite ke invoice pembeli.
              </p>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  ['all', 'Semua'],
                  ['pending', 'Pending / Proses'],
                  ['warranty', 'Klaim Garansi'],
                  ['delivered', 'Terkirim'],
                ] as const
              ).map(([k, lbl]) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setOrderFilter(k)}
                  className={`rounded-lg px-2.5 py-1 text-xs font-medium ${
                    orderFilter === k
                      ? 'bg-slate-900 text-white'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {lbl}
                </button>
              ))}
            </div>
          </div>

          <div className="divide-y divide-slate-200">
            {loading ? (
              <div className="px-4 py-8 text-center text-sm text-slate-500">
                Memuat pesanan store...
              </div>
            ) : filteredOrders.length === 0 ? (
              <div className="px-4 py-8 text-center text-sm text-slate-500">
                Belum ada pesanan marketplace pada filter ini.
              </div>
            ) : (
              filteredOrders.map((order) => {
                const badge = ORDER_STATUS_BADGE[order.status];
                return (
                  <div
                    key={order.id}
                    className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between sm:px-5"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <code className="font-mono text-xs font-bold text-slate-900">
                          {order.invoice_code}
                        </code>
                        <span
                          className={`inline-flex rounded-md border px-2 py-0.5 text-[11px] font-semibold ${badge.className}`}
                        >
                          {badge.label}
                        </span>
                        <span className="font-mono text-xs font-bold text-blue-700">
                          {formatRupiah(order.total_price_idr)}
                        </span>
                      </div>

                      <div className="text-sm font-semibold text-slate-900">
                        {order.product_title} ({order.quantity}×)
                      </div>

                      <div className="text-xs text-slate-600">
                        Pembeli: <strong>{order.buyer_name}</strong> ({order.buyer_email} · WA{' '}
                        {order.buyer_contact}) · Pengirim QRIS:{' '}
                        <strong>{order.payment_sender ?? '-'}</strong>
                      </div>

                      {order.buyer_input && (
                        <div className="rounded-lg bg-slate-50 px-2.5 py-1.5 text-xs text-slate-700">
                          <strong>Request pembeli:</strong> {order.buyer_input}
                        </div>
                      )}

                      {order.warranty_claim_note && (
                        <div className="flex items-start gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-xs text-rose-800">
                          <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                          <span>
                            <strong>Keluhan Garansi:</strong> {order.warranty_claim_note}
                          </span>
                        </div>
                      )}

                      {order.status === 'rejected' && order.admin_note && (
                        <div className="rounded-lg border border-red-100 bg-red-50/70 px-2.5 py-1.5 text-xs text-red-700">
                          <strong>Alasan penolakan:</strong> {order.admin_note}
                        </div>
                      )}
                    </div>

                    <div className="flex shrink-0 flex-wrap items-center gap-2">
                      {order.status === 'rejected' ? (
                        <span className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-500">
                          Ditutup (Ditolak)
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => openDeliverModal(order)}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
                        >
                          <Send className="h-3.5 w-3.5" />
                          {order.status === 'warranty_requested'
                            ? 'Kirim Pengganti'
                            : order.status === 'delivered' || order.status === 'warranty_resolved'
                              ? 'Edit Pengiriman'
                              : 'Proses & Kirim'}
                        </button>
                      )}

                      {order.status === 'awaiting_verification' && (
                        <button
                          type="button"
                          onClick={() => handleRejectOrder(order)}
                          className="inline-flex items-center gap-1 rounded-lg border border-red-200 px-3 py-2 text-xs font-semibold text-red-600 hover:bg-red-50"
                        >
                          <X className="h-3.5 w-3.5" />
                          Tolak
                        </button>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </section>
      )}

      {/* Sub-tab 2: Product Catalog */}
      {subTab === 'catalog' && (
        <section className="rounded-2xl border border-slate-200 bg-white">
          <div className="border-b border-slate-200 px-4 py-3.5 sm:px-5">
            <h3 className="text-sm font-semibold text-slate-900 sm:text-base">
              Katalog Produk Digital (Acuan Modal vs Jual +100%)
            </h3>
            <p className="text-xs text-slate-500">
              {fromDatabase
                ? 'Menampilkan katalog tersimpan di database Supabase store_products.'
                : `Menampilkan ${DEFAULT_STORE_PRODUCTS.length} produk default (+100%). Klik "Sinkronkan ${DEFAULT_STORE_PRODUCTS.length} Produk Default (+100%)" di kanan atas untuk mengaktifkan edit langsung di database.`}
            </p>
          </div>

          <div className="divide-y divide-slate-200">
            {products.map((prod) => (
              <div
                key={prod.id}
                className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between sm:px-5"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="font-semibold text-slate-900">{prod.title}</span>
                    <span className="rounded bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-600">
                      {prod.category}
                    </span>
                    {prod.isFlashSale && (
                      <span className="inline-flex items-center gap-0.5 rounded bg-rose-50 px-1.5 py-0.5 text-[10px] font-semibold text-rose-600">
                        <Flame className="h-3 w-3" />
                        Flash Sale
                      </span>
                    )}
                    {!prod.isActive && (
                      <span className="rounded bg-slate-200 px-1.5 py-0.5 text-[10px] font-semibold text-slate-700">
                        Nonaktif
                      </span>
                    )}
                  </div>
                  <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-600">
                    <span>
                      Modal:{' '}
                      <strong className="font-mono">{formatRupiah(prod.basePriceIdr)}</strong>
                    </span>
                    <span>
                      Jual:{' '}
                      <strong className="font-mono text-blue-700">
                        {formatRupiah(prod.sellPriceIdr)}
                      </strong>
                    </span>
                    <span>Stok: {prod.stock}</span>
                    <span>Terjual: {prod.soldCount}</span>
                  </div>
                </div>

                <div className="flex shrink-0 flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleToggleProductField(prod, 'isFlashSale')}
                    className={`rounded-lg border px-2.5 py-1.5 text-xs font-medium ${
                      prod.isFlashSale
                        ? 'border-rose-200 bg-rose-50 text-rose-700'
                        : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    Flash
                  </button>
                  <button
                    type="button"
                    onClick={() => handleToggleProductField(prod, 'isActive')}
                    className={`rounded-lg border px-2.5 py-1.5 text-xs font-medium ${
                      prod.isActive
                        ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                        : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    {prod.isActive ? 'Aktif' : 'Nonaktif'}
                  </button>
                  {fromDatabase && (
                    <>
                      <button
                        type="button"
                        onClick={() => openEditProduct(prod)}
                        aria-label="Edit produk"
                        className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-100"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteProduct(prod)}
                        aria-label="Hapus produk"
                        className="rounded-lg border border-red-200 p-1.5 text-red-600 hover:bg-red-50"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </>
                  )}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Delivery Modal */}
      {deliverModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-900/45 p-3 py-6 backdrop-blur-xs">
          <div className="my-auto max-h-[88dvh] w-full max-w-lg overflow-y-auto rounded-2xl border border-slate-200 bg-white p-5 shadow-xl">
            <div className="flex items-start justify-between gap-2 border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  Kirim Produk — {deliverModal.invoice_code}
                </h3>
                <p className="text-xs text-slate-500">
                  {deliverModal.product_title} ({deliverModal.quantity}×) · Pembeli:{' '}
                  {deliverModal.buyer_name}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDeliverModal(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleDeliverOrder} className="mt-4 space-y-4">
              {deliverModal.buyer_input && (
                <div className="rounded-lg bg-slate-50 p-3 text-xs text-slate-700">
                  <strong>Catatan/Email dari Pembeli:</strong> {deliverModal.buyer_input}
                </div>
              )}
              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Data Produk / Akun yang Dikirim ke Pembeli
                </label>
                <textarea
                  rows={5}
                  required
                  value={deliveryPayload}
                  onChange={(e) => setDeliveryPayload(e.target.value)}
                  placeholder="Contoh: Email: akun@domain.com | Password: *** | Atau link invite & instruksi login"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs text-slate-900 focus:border-blue-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Catatan Penjual (opsional)
                </label>
                <input
                  type="text"
                  value={adminNote}
                  onChange={(e) => setAdminNote(e.target.value)}
                  placeholder="Garansi aktif 30 hari, jangan ubah email utama"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-blue-500 focus:outline-none"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setDeliverModal(null)}
                  className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={savingOrder}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
                >
                  <Check className="h-3.5 w-3.5" />
                  {savingOrder ? 'Menyimpan...' : 'Simpan & Tandai Dikirim'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Product Create/Edit Modal */}
      {productModal.open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-900/45 p-3 py-6 backdrop-blur-xs">
          <div className="my-auto max-h-[88dvh] w-full max-w-lg overflow-y-auto rounded-2xl border border-slate-200 bg-white p-5 shadow-xl">
            <div className="flex items-start justify-between gap-2 border-b border-slate-100 pb-3">
              <h3 className="text-base font-bold text-slate-900">
                {productModal.mode === 'edit' ? 'Edit Produk Store' : 'Tambah Produk Store'}
              </h3>
              <button
                type="button"
                onClick={() => setProductModal({ open: false, mode: 'create', target: null })}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSaveProduct} className="mt-4 space-y-3.5 text-xs">
              <div>
                <label className="block font-semibold text-slate-700">Nama Produk</label>
                <input
                  type="text"
                  required
                  value={pTitle}
                  onChange={(e) => setPTitle(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700">Kategori</label>
                  <select
                    value={pCategory}
                    onChange={(e) => setPCategory(e.target.value as StoreCategory)}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900"
                  >
                    {STORE_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700">Tema Cover</label>
                  <select
                    value={pTheme}
                    onChange={(e) => setPTheme(e.target.value as StoreTheme)}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900"
                  >
                    {STORE_THEMES.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700">Harga Modal (Rp)</label>
                  <input
                    type="number"
                    min={0}
                    value={pBasePrice}
                    onChange={(e) => setPBasePrice(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm text-slate-900"
                  />
                </div>
                <div>
                  <div className="flex items-center justify-between">
                    <label className="block font-semibold text-slate-700">Harga Jual (Rp)</label>
                    <button
                      type="button"
                      onClick={() =>
                        setPSellPrice(String(applyStoreMarkup100(Number(pBasePrice) || 0)))
                      }
                      className="text-[11px] font-semibold text-blue-600 hover:underline"
                    >
                      Set 2× (+100%)
                    </button>
                  </div>
                  <input
                    type="number"
                    min={1}
                    required
                    value={pSellPrice}
                    onChange={(e) => setPSellPrice(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm text-slate-900"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2.5">
                <div>
                  <label className="block font-semibold text-slate-700">Harga Coret (opsional)</label>
                  <input
                    type="number"
                    min={0}
                    value={pCompareAt}
                    onChange={(e) => setPCompareAt(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-2 font-mono text-xs text-slate-900"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700">Stok</label>
                  <input
                    type="number"
                    min={0}
                    value={pStock}
                    onChange={(e) => setPStock(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-2 font-mono text-xs text-slate-900"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700">Garansi (Hari)</label>
                  <input
                    type="number"
                    min={0}
                    value={pWarrantyDays}
                    onChange={(e) => setPWarrantyDays(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-2 font-mono text-xs text-slate-900"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700">Badge</label>
                  <input
                    type="text"
                    value={pBadge}
                    onChange={(e) => setPBadge(e.target.value)}
                    placeholder="Instan / Flash Sale"
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700">Estimasi Kirim</label>
                  <input
                    type="text"
                    value={pDeliveryEstimate}
                    onChange={(e) => setPDeliveryEstimate(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700">
                  Pertanyaan Input ke Pembeli (opsional, mis. email invite)
                </label>
                <input
                  type="text"
                  value={pCustomerInput}
                  onChange={(e) => setPCustomerInput(e.target.value)}
                  placeholder="Kosongkan jika langsung kirim akun"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700">Deskripsi</label>
                <textarea
                  rows={3}
                  value={pDescription}
                  onChange={(e) => setPDescription(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900"
                />
              </div>

              <label className="inline-flex items-center gap-2 font-semibold text-slate-700">
                <input
                  type="checkbox"
                  checked={pFlashSale}
                  onChange={(e) => setPFlashSale(e.target.checked)}
                />
                Tampilkan di bagian Flash Sale
              </label>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setProductModal({ open: false, mode: 'create', target: null })}
                  className="rounded-lg border border-slate-300 px-4 py-2 font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={savingProduct}
                  className="rounded-lg bg-blue-600 px-4 py-2 font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
                >
                  {savingProduct ? 'Menyimpan...' : 'Simpan Produk'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
