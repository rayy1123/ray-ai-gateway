'use client';

import { useState } from 'react';
import { ArrowRight, Check, Copy, FolderOpen, KeyRound } from 'lucide-react';

interface CreatedKeyModalProps {
  keyName: string;
  rawKey: string;
  baseUrl?: string;
  onOpenTutorial?: () => void;
  onClose: () => void;
}

export function CreatedKeyModal({
  keyName,
  rawKey,
  baseUrl,
  onOpenTutorial,
  onClose,
}: CreatedKeyModalProps) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(rawKey);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard failure
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-900/45 p-3 py-6 backdrop-blur-xs sm:p-4">
      <div className="my-auto max-h-[88dvh] w-full max-w-lg overflow-y-auto rounded-2xl border border-slate-200 bg-white p-4 shadow-xl sm:p-6">
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
            <KeyRound className="h-5 w-5" />
          </span>
          <div className="min-w-0">
            <h2 className="text-lg font-semibold text-slate-900">API Key Siap Digunakan</h2>
            <p className="truncate text-xs text-slate-500">Label / Pembeli: {keyName}</p>
          </div>
        </div>

        <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs leading-5 text-amber-800">
          Simpan key ini sekarang. Demi keamanan, Ray AI hanya menyimpan hash dan tidak dapat menampilkan kembali key penuh setelah modal ini ditutup.
        </div>

        <div className="mt-4 flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 p-3">
          <code className="overflow-x-auto font-mono text-xs text-slate-900 sm:text-sm">
            {rawKey}
          </code>
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-700"
          >
            {copied ? (
              <>
                <Check className="h-3.5 w-3.5" />
                Tersalin
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" />
                Salin
              </>
            )}
          </button>
        </div>

        {baseUrl && (
          <div className="mt-4 rounded-xl border border-blue-100 bg-blue-50/70 p-3.5 text-xs leading-5 text-slate-700">
            <div className="flex items-center gap-1.5 font-semibold text-blue-900">
              <FolderOpen className="h-3.5 w-3.5 text-blue-600" />
              Mau dipasang ke mana?
            </div>
            <ul className="mt-1.5 space-y-1 text-[11px] text-slate-600">
              <li>
                <strong>OpenCode:</strong> tempel ke <code className="font-mono text-slate-800">./opencode.json</code> atau global <code className="font-mono text-slate-800">~/.config/opencode/opencode.json</code>
              </li>
              <li>
                <strong>Next.js / Backend:</strong> simpan di <code className="font-mono text-slate-800">.env.local</code> (<code className="font-mono">OPENAI_BASE_URL</code> &amp; <code className="font-mono">OPENAI_API_KEY</code>)
              </li>
              <li>
                <strong>Base URL:</strong> <code className="break-all font-mono text-slate-800">{baseUrl}</code>
              </li>
            </ul>
          </div>
        )}

        <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-800 hover:bg-slate-50"
          >
            Tutup
          </button>
          {onOpenTutorial && (
            <button
              type="button"
              onClick={onOpenTutorial}
              className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700"
            >
              Lihat Tutorial Pemasangan
              <ArrowRight className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
