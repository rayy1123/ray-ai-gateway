'use client';

import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import Link from 'next/link';
import { Bell, Sparkles, X } from 'lucide-react';
import { RayPointCoin } from '@/components/RayPointBadge';

const ANNOUNCEMENT_STORAGE_KEY = 'rayai_announcement_seen_v1';

interface AnnouncementItem {
  title: string;
  subtitle: string;
  highlight: string;
  oldValue?: string;
}

const ANNOUNCEMENT_ITEMS: AnnouncementItem[] = [
  {
    title: 'Sistem Ray-Point (RP) Top Up QRIS',
    subtitle: 'Isi saldo QRIS instan · 1 RP = Rp 1',
    oldValue: 'Manual',
    highlight: '1 RP = Rp 1',
  },
  {
    title: '79+ Model AI OpenAI-Compatible',
    subtitle: 'Claude 5.5, GPT-6.2, Gemini 4, DeepSeek V4.1',
    highlight: '1 Key ray-...',
  },
  {
    title: 'Setelan Tool Agentic & Streaming',
    subtitle: 'OpenCode, Cursor, Cline · Aktifkan SSE',
    highlight: 'Timeout ≥ 300 dtk',
  },
];

interface AnnouncementModalProps {
  open: boolean;
  onClose: () => void;
}

export function AnnouncementModal({ open, onClose }: AnnouncementModalProps) {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);

    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open, onClose]);

  if (!open || !mounted) return null;

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="ray-announcement-title"
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-900/50 p-3 py-6 backdrop-blur-[2px] sm:p-4"
      onClick={onClose}
    >
      <div
        className="my-auto max-h-[86dvh] w-full max-w-lg overflow-y-auto rounded-3xl border border-slate-200 bg-white p-4 shadow-2xl sm:p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-800">
            <Sparkles className="h-3.5 w-3.5 shrink-0 text-amber-600" />
            Pembaruan layanan · Penting
          </span>

          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup pemberitahuan"
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-blue-200 bg-white text-slate-600 transition-colors hover:bg-slate-50 hover:text-slate-900"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <h2
          id="ray-announcement-title"
          className="mt-3.5 text-lg font-bold tracking-tight text-slate-900 sm:mt-4 sm:text-xl"
        >
          Pembaruan Ray AI: Ray-Point (RP) &amp; Katalog 79+ Model
        </h2>
        <p className="mt-2 text-xs leading-5 text-slate-600 sm:text-sm sm:leading-6">
          Kini top up kuota menggunakan sistem <strong>Ray-Point (RP)</strong> dengan rasio 1 RP = Rp 1 lewat QRIS. Satu API key <code className="font-mono text-xs text-slate-800">ray-...</code> bisa langsung dipakai di OpenCode, Cursor, Cline, Python, dan Node.js.
        </p>

        <div className="mt-4 divide-y divide-slate-100 rounded-2xl border border-slate-200 bg-slate-50/70">
          {ANNOUNCEMENT_ITEMS.map((item) => (
            <div
              key={item.title}
              className="flex flex-col gap-1 px-3.5 py-3 sm:flex-row sm:items-center sm:justify-between sm:gap-3 sm:px-4"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-900 sm:text-sm">
                  {item.title.includes('Ray-Point') && <RayPointCoin size="xs" />}
                  <span>{item.title}</span>
                </div>
                <div className="mt-0.5 text-[11px] text-slate-500 sm:text-xs">
                  {item.subtitle}
                </div>
              </div>
              <div className="shrink-0 font-mono text-xs sm:text-right sm:text-sm">
                {item.oldValue && (
                  <span className="mr-1.5 text-slate-400 line-through">{item.oldValue}</span>
                )}
                <span className="font-bold text-blue-700 sm:text-slate-900">{item.highlight}</span>
              </div>
            </div>
          ))}
        </div>

        <div className="mt-4 grid grid-cols-1 gap-2.5 sm:mt-5 sm:grid-cols-2">
          <Link
            href="/#models"
            onClick={onClose}
            className="inline-flex items-center justify-center rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-800 transition-colors hover:bg-slate-50"
          >
            Lihat tabel harga
          </Link>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center justify-center rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-2xs transition-colors hover:bg-blue-700"
          >
            Mengerti
          </button>
        </div>

        <p className="mt-3 text-center text-[11px] text-slate-500">
          Muncul sekali. Baca lagi kapan saja lewat lonceng Pengumuman.
        </p>
      </div>
    </div>,
    document.body
  );
}

interface AnnouncementBellProps {
  autoOpen?: boolean;
}

export function AnnouncementBell({ autoOpen = false }: AnnouncementBellProps) {
  const [open, setOpen] = useState(false);
  const [hasUnread, setHasUnread] = useState(false);

  useEffect(() => {
    try {
      const seen = window.localStorage.getItem(ANNOUNCEMENT_STORAGE_KEY);
      if (!seen) {
        setHasUnread(true);
        if (autoOpen) {
          setOpen(true);
        }
      }
    } catch {
      // Ignore storage failures
    }
  }, [autoOpen]);

  const handleClose = () => {
    setOpen(false);
    setHasUnread(false);
    try {
      window.localStorage.setItem(ANNOUNCEMENT_STORAGE_KEY, '1');
    } catch {
      // Ignore storage failures
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        title="Pengumuman layanan"
        aria-label="Buka pengumuman layanan"
        className="relative inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition-colors hover:bg-slate-50 hover:text-slate-900"
      >
        <Bell className="h-4 w-4" />
        {hasUnread && (
          <span
            aria-hidden="true"
            className="absolute -top-1 -right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-bold text-white"
          >
            1
          </span>
        )}
      </button>

      <AnnouncementModal open={open} onClose={handleClose} />
    </>
  );
}
