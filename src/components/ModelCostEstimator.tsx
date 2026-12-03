'use client';

import { useState } from 'react';
import { Calculator } from 'lucide-react';
import {
  DEFAULT_MARKUP_PERCENT,
  DEFAULT_USD_TO_IDR,
  estimateRequestCostUsd,
  formatRayPoints,
  formatUsd,
  usdToRayPoints,
  type ModelCatalogItem,
} from '@/lib/models-catalog';

interface ModelCostEstimatorProps {
  model: ModelCatalogItem;
}

export function ModelCostEstimator({ model }: ModelCostEstimatorProps) {
  const [inputTokens, setInputTokens] = useState(2000);
  const [outputTokens, setOutputTokens] = useState(1000);

  const estimatedUsd = estimateRequestCostUsd(
    model,
    inputTokens,
    outputTokens,
    DEFAULT_MARKUP_PERCENT
  );

  return (
    <div className="rounded-2xl border border-slate-200 bg-slate-50 p-5">
      <div className="flex items-center gap-2">
        <Calculator className="h-4 w-4 text-blue-600" />
        <h2 className="text-sm font-semibold text-slate-900">Kalkulator Estimasi Biaya Request</h2>
      </div>
      <p className="mt-1 text-xs text-slate-600">
        Simulasikan perkiraan biaya 1 kali pemanggilan model berdasarkan jumlah token input &amp; output.
      </p>

      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <div>
          <label className="block text-xs font-medium text-slate-700">Input Tokens</label>
          <input
            type="number"
            min={0}
            step={500}
            value={inputTokens}
            onChange={(e) => setInputTokens(Math.max(0, Number(e.target.value) || 0))}
            className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm text-slate-900"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-700">Output Tokens</label>
          <input
            type="number"
            min={0}
            step={500}
            value={outputTokens}
            onChange={(e) => setOutputTokens(Math.max(0, Number(e.target.value) || 0))}
            className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm text-slate-900"
          />
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-4 py-3">
        <span className="text-xs font-medium text-slate-600">Estimasi Total per Request</span>
        <div className="text-right font-mono">
          <span className="text-base font-bold text-blue-700">
            {formatRayPoints(usdToRayPoints(estimatedUsd, DEFAULT_USD_TO_IDR))}
          </span>
          <span className="ml-2 text-xs text-slate-500">(≈ {formatUsd(estimatedUsd)})</span>
        </div>
      </div>
    </div>
  );
}
