'use client';

import { useState } from 'react';
import { Check, Copy, KeyRound } from 'lucide-react';

interface CreatedKeyModalProps {
  keyName: string;
  rawKey: string;
  onClose: () => void;
}

export function CreatedKeyModal({ keyName, rawKey, onClose }: CreatedKeyModalProps) {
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
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-xs">
      <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
            <KeyRound className="h-5 w-5" />
          </span>
          <div>
            <h2 className="text-lg font-semibold text-slate-900">API Key Siap Digunakan</h2>
            <p className="text-xs text-slate-500">Pembeli: {keyName}</p>
          </div>
        </div>

        <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs leading-5 text-amber-800">
          Simpan atau kirimkan key ini sekarang. Demi keamanan, Ray AI hanya menyimpan hash dan tidak dapat menampilkan kembali key penuh setelah modal ini ditutup.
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

        <div className="mt-5 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-800 hover:bg-slate-50"
          >
            Selesai
          </button>
        </div>
      </div>
    </div>
  );
}
