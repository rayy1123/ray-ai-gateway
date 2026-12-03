'use client';

import { useState, type FormEvent } from 'react';
import { X } from 'lucide-react';
import type { ApiKeyRow } from '@/lib/supabase';

export type PublicApiKey = Omit<ApiKeyRow, 'key_hash' | 'upstream_key_encrypted'>;

export interface KeyFormPayload {
  name: string;
  notes: string | null;
  upstreamApiKey?: string;
  clearUpstreamApiKey?: boolean;
  maxRequests: number | null;
  maxTokens: number | null;
  expiresAt: string | null;
  isActive: boolean;
}

interface KeyFormModalProps {
  mode: 'create' | 'edit';
  initialKey?: PublicApiKey | null;
  onClose: () => void;
  onSubmit: (payload: KeyFormPayload) => Promise<void>;
}

function toDatetimeLocalValue(iso: string | null | undefined): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function KeyFormModal({ mode, initialKey, onClose, onSubmit }: KeyFormModalProps) {
  const [name, setName] = useState(initialKey?.name ?? '');
  const [notes, setNotes] = useState(initialKey?.notes ?? '');
  const [upstreamApiKey, setUpstreamApiKey] = useState('');
  const [clearUpstreamApiKey, setClearUpstreamApiKey] = useState(false);
  const [maxRequests, setMaxRequests] = useState(
    initialKey?.max_requests !== null && initialKey?.max_requests !== undefined
      ? String(initialKey.max_requests)
      : ''
  );
  const [maxTokens, setMaxTokens] = useState(
    initialKey?.max_tokens !== null && initialKey?.max_tokens !== undefined
      ? String(initialKey.max_tokens)
      : ''
  );
  const [expiresAt, setExpiresAt] = useState(toDatetimeLocalValue(initialKey?.expires_at));
  const [isActive, setIsActive] = useState(initialKey?.is_active ?? true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!name.trim()) {
      setError('Nama pembeli wajib diisi.');
      return;
    }

    const parsedReq = maxRequests.trim() === '' ? null : Number(maxRequests);
    if (parsedReq !== null && (!Number.isInteger(parsedReq) || parsedReq < 0)) {
      setError('Batas request harus bilangan bulat >= 0.');
      return;
    }

    const parsedTok = maxTokens.trim() === '' ? null : Number(maxTokens);
    if (parsedTok !== null && (!Number.isInteger(parsedTok) || parsedTok < 0)) {
      setError('Batas token harus bilangan bulat >= 0.');
      return;
    }

    let isoExpiry: string | null = null;
    if (expiresAt.trim()) {
      const date = new Date(expiresAt);
      if (Number.isNaN(date.getTime())) {
        setError('Format tanggal kedaluwarsa tidak valid.');
        return;
      }
      isoExpiry = date.toISOString();
    }

    setSaving(true);
    try {
      await onSubmit({
        name: name.trim(),
        notes: notes.trim() ? notes.trim() : null,
        upstreamApiKey: upstreamApiKey.trim() ? upstreamApiKey.trim() : undefined,
        clearUpstreamApiKey: clearUpstreamApiKey || undefined,
        maxRequests: parsedReq,
        maxTokens: parsedTok,
        expiresAt: isoExpiry,
        isActive,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan API key.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-900/40 p-3 py-6 backdrop-blur-xs sm:p-4">
      <div className="my-auto max-h-[88dvh] w-full max-w-lg overflow-y-auto rounded-2xl border border-slate-200 bg-white p-4 shadow-xl sm:p-6">
        <div className="flex items-center justify-between border-b border-slate-100 pb-4">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">
              {mode === 'create' ? 'Buat API Key Pembeli' : 'Edit API Key Pembeli'}
            </h2>
            <p className="text-xs text-slate-500">
              Kosongkan batas kuota atau masa aktif jika tidak ingin dibatasi.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup modal"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div>
            <label className="block text-sm font-medium text-slate-700">
              Nama / Label Pembeli
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Contoh: Budi — Paket Pro 30 Hari"
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:ring-2 focus:ring-blue-100 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700">
              Upstream API Key Pembeli (gk-...)
            </label>
            <input
              type="password"
              value={upstreamApiKey}
              disabled={clearUpstreamApiKey}
              onChange={(e) => setUpstreamApiKey(e.target.value)}
              placeholder={
                mode === 'edit' && initialKey?.upstream_key_prefix
                  ? `Terpasang: ${initialKey.upstream_key_prefix} (kosongkan jika tetap)`
                  : 'Tempel key gk-... (opsional jika pakai UPSTREAM_API_KEY env)'
              }
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm text-slate-900 focus:border-blue-500 focus:ring-2 focus:ring-blue-100 focus:outline-none disabled:bg-slate-100"
            />
            {mode === 'edit' && initialKey?.upstream_key_prefix && (
              <label className="mt-1.5 flex items-center gap-2 text-xs text-slate-600">
                <input
                  type="checkbox"
                  checked={clearUpstreamApiKey}
                  onChange={(e) => {
                    setClearUpstreamApiKey(e.target.checked);
                    if (e.target.checked) setUpstreamApiKey('');
                  }}
                  className="h-3.5 w-3.5 rounded border-slate-300 text-blue-600"
                />
                Hapus key upstream khusus (kembali ke default env)
              </label>
            )}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-sm font-medium text-slate-700">
                Batas Request (opsional)
              </label>
              <input
                type="number"
                min={0}
                step={1}
                value={maxRequests}
                onChange={(e) => setMaxRequests(e.target.value)}
                placeholder="Tanpa batas"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:ring-2 focus:ring-blue-100 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700">
                Batas Total Token (opsional)
              </label>
              <input
                type="number"
                min={0}
                step={1}
                value={maxTokens}
                onChange={(e) => setMaxTokens(e.target.value)}
                placeholder="Tanpa batas"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:ring-2 focus:ring-blue-100 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700">
              Masa Aktif Hingga (opsional)
            </label>
            <input
              type="datetime-local"
              value={expiresAt}
              onChange={(e) => setExpiresAt(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:ring-2 focus:ring-blue-100 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700">
              Catatan Admin (opsional)
            </label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Kontak WhatsApp pembeli atau detail paket"
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:ring-2 focus:ring-blue-100 focus:outline-none"
            />
          </div>

          <label className="flex items-center gap-2.5 text-sm text-slate-700">
            <input
              type="checkbox"
              checked={isActive}
              onChange={(e) => setIsActive(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
            />
            Key langsung aktif digunakan
          </label>

          {error && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
              {error}
            </div>
          )}

          <div className="flex justify-end gap-2.5 border-t border-slate-100 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
            >
              {saving ? 'Menyimpan...' : mode === 'create' ? 'Buat Key' : 'Simpan Perubahan'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
