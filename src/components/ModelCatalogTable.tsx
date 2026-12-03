'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { Check, Copy, Search, Image as ImageIcon, MessageSquare } from 'lucide-react';
import { ModelLogo } from '@/components/ModelLogo';
import { RayPointAmount } from '@/components/RayPointBadge';
import {
  MODEL_CATALOG,
  DEFAULT_MARKUP_PERCENT,
  DEFAULT_USD_TO_IDR,
  applyPriceMarkup,
  formatUsd,
  parseContextTokens,
  usdToRayPoints,
  type ModelCatalogItem,
} from '@/lib/models-catalog';

interface ModelCatalogTableProps {
  mode: 'public' | 'admin';
}

const FAMILIES: Array<'All' | ModelCatalogItem['family']> = [
  'All',
  'Claude',
  'GPT',
  'Gemini',
  'DeepSeek',
  'GLM',
  'Kimi',
  'Qwen',
  'MiniMax',
  'Mistral',
  'Other',
];

type SortMode = 'default' | 'cheapest' | 'expensive' | 'context';

export function ModelCatalogTable({ mode }: ModelCatalogTableProps) {
  const [search, setSearch] = useState('');
  const [family, setFamily] = useState<'All' | ModelCatalogItem['family']>('All');
  const [tierFilter, setTierFilter] = useState<'All' | 'Standard' | 'Budget'>('All');
  const [visionOnly, setVisionOnly] = useState(false);
  const [sortBy, setSortBy] = useState<SortMode>('default');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [markupPercent, setMarkupPercent] = useState(DEFAULT_MARKUP_PERCENT);
  const [usdToIdr, setUsdToIdr] = useState(DEFAULT_USD_TO_IDR);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = MODEL_CATALOG.filter((m) => {
      if (family !== 'All' && m.family !== family) return false;
      if (tierFilter !== 'All' && m.tier !== tierFilter) return false;
      if (visionOnly && m.capability !== 'Supports images') return false;
      if (!q) return true;
      return m.name.toLowerCase().includes(q) || m.id.toLowerCase().includes(q);
    });

    if (sortBy === 'cheapest') {
      return [...list].sort((a, b) => a.baseRequestUsd - b.baseRequestUsd);
    }
    if (sortBy === 'expensive') {
      return [...list].sort((a, b) => b.baseRequestUsd - a.baseRequestUsd);
    }
    if (sortBy === 'context') {
      return [...list].sort(
        (a, b) => parseContextTokens(b.context) - parseContextTokens(a.context)
      );
    }
    return list;
  }, [search, family, tierFilter, visionOnly, sortBy]);

  const handleCopyId = async (id: string) => {
    try {
      await navigator.clipboard.writeText(id);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1500);
    } catch {
      // Ignore clipboard failure
    }
  };

  return (
    <div className="space-y-4">
      {mode === 'admin' && (
        <div className="grid gap-4 rounded-2xl border border-blue-200 bg-blue-50/50 p-4 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-semibold text-slate-700">
              Markup Harga Jual (%) — Default +100% (2× modal)
            </label>
            <input
              type="number"
              min={0}
              step={10}
              value={markupPercent}
              onChange={(e) => setMarkupPercent(Math.max(0, Number(e.target.value) || 0))}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700">
              Kurs Estimasi USD → IDR
            </label>
            <input
              type="number"
              min={1000}
              step={100}
              value={usdToIdr}
              onChange={(e) => setUsdToIdr(Math.max(1000, Number(e.target.value) || DEFAULT_USD_TO_IDR))}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900"
            />
          </div>
        </div>
      )}

      <div className="rounded-2xl border border-slate-200 bg-white">
        <div className="space-y-3 border-b border-slate-200 p-4">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div className="relative w-full lg:max-w-xs">
              <Search className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-slate-400" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari model (mis. claude-opus-5-5)..."
                className="w-full rounded-lg border border-slate-300 bg-white py-2 pr-3 pl-9 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-100 focus:outline-none"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <label className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-700">
                <input
                  type="checkbox"
                  checked={visionOnly}
                  onChange={(e) => setVisionOnly(e.target.checked)}
                  className="h-3.5 w-3.5 rounded border-slate-300 text-blue-600"
                />
                Vision Only
              </label>

              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as SortMode)}
                aria-label="Urutkan model"
                className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 focus:border-blue-500 focus:outline-none"
              >
                <option value="default">Urutan: Default</option>
                <option value="cheapest">Urutan: Termurah</option>
                <option value="expensive">Urutan: Termahal</option>
                <option value="context">Urutan: Context Terbesar</option>
              </select>

              <div className="flex items-center gap-1">
                {(['All', 'Standard', 'Budget'] as const).map((tier) => (
                  <button
                    key={tier}
                    type="button"
                    onClick={() => setTierFilter(tier)}
                    className={`rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors ${
                      tierFilter === tier
                        ? 'bg-slate-900 text-white'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    {tier === 'All' ? `Semua (${MODEL_CATALOG.length})` : tier}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="flex flex-nowrap gap-1.5 overflow-x-auto pb-1 sm:flex-wrap sm:overflow-visible sm:pb-0">
            {FAMILIES.map((fam) => (
              <button
                key={fam}
                type="button"
                onClick={() => setFamily(fam)}
                className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors ${
                  family === fam
                    ? 'bg-blue-600 text-white'
                    : 'border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                }`}
              >
                {fam !== 'All' && (
                  <ModelLogo
                    family={fam}
                    size="xs"
                    bare={family !== fam}
                    className={family === fam ? 'border-white/30 bg-white' : ''}
                  />
                )}
                <span>{fam}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Mobile Card View */}
        <div className="divide-y divide-slate-200 md:hidden">
          {filtered.length === 0 ? (
            <div className="px-4 py-8 text-center text-sm text-slate-500">
              Tidak ada model yang cocok dengan pencarian Anda.
            </div>
          ) : (
            <div className="max-h-[560px] divide-y divide-slate-200 overflow-y-auto">
              {filtered.map((m) => {
                const sellIn = applyPriceMarkup(m.baseInputUsdPer1M, markupPercent);
                const sellOut = applyPriceMarkup(m.baseOutputUsdPer1M, markupPercent);
                const sellReq = applyPriceMarkup(m.baseRequestUsd, markupPercent);
                const rpIn = usdToRayPoints(sellIn, usdToIdr);
                const rpOut = usdToRayPoints(sellOut, usdToIdr);
                const rpReq = usdToRayPoints(sellReq, usdToIdr);

                return (
                  <div key={m.id} className="space-y-2.5 p-4">
                    <div className="flex items-start justify-between gap-2.5">
                      <div className="flex min-w-0 items-start gap-2.5">
                        <ModelLogo family={m.family} modelId={m.id} size="md" className="mt-0.5" />
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <Link
                              href={`/model/${m.id}`}
                              className="font-semibold text-slate-900 hover:text-blue-600"
                            >
                              {m.name}
                            </Link>
                            {m.tier === 'Budget' && (
                              <span className="rounded bg-emerald-50 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700">
                                Budget
                              </span>
                            )}
                          </div>
                          <div className="mt-0.5 flex flex-wrap items-center gap-1.5">
                            <span className="break-all font-mono text-[11px] text-slate-500">
                              {m.id}
                            </span>
                            <button
                              type="button"
                              onClick={() => handleCopyId(m.id)}
                              title="Salin Model ID"
                              className="inline-flex items-center gap-1 rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-[10px] font-medium text-slate-600"
                            >
                              {copiedId === m.id ? (
                                <>
                                  <Check className="h-2.5 w-2.5 text-emerald-600" />
                                  Tersalin
                                </>
                              ) : (
                                <>
                                  <Copy className="h-2.5 w-2.5" />
                                  Copy
                                </>
                              )}
                            </button>
                          </div>
                        </div>
                      </div>

                      <div className="flex shrink-0 flex-col items-end gap-1 text-[11px] text-slate-600">
                        <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono font-semibold text-slate-700">
                          {m.context}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          {m.capability === 'Supports images' ? (
                            <ImageIcon className="h-3 w-3 text-blue-600" />
                          ) : (
                            <MessageSquare className="h-3 w-3 text-slate-400" />
                          )}
                          {m.capability === 'Supports images' ? 'Vision' : 'Text'}
                        </span>
                      </div>
                    </div>

                    {m.note && <div className="text-[11px] text-slate-500">{m.note}</div>}

                    <div className="grid grid-cols-3 gap-2 rounded-xl border border-slate-100 bg-slate-50/80 p-2.5 text-xs">
                      <div>
                        <div className="text-[10px] font-medium text-slate-500">Input /1M</div>
                        <div className="mt-0.5 font-semibold text-slate-900">
                          <RayPointAmount rp={rpIn} size="xs" />
                        </div>
                        {sellIn > 0 && (
                          <div className="font-mono text-[10px] text-slate-400">
                            {mode === 'admin'
                              ? `Modal ${formatUsd(m.baseInputUsdPer1M)}`
                              : `≈ ${formatUsd(sellIn)}`}
                          </div>
                        )}
                      </div>
                      <div>
                        <div className="text-[10px] font-medium text-slate-500">Output /1M</div>
                        <div className="mt-0.5 font-semibold text-slate-900">
                          <RayPointAmount rp={rpOut} size="xs" />
                        </div>
                        {sellOut > 0 && (
                          <div className="font-mono text-[10px] text-slate-400">
                            {mode === 'admin'
                              ? `Modal ${formatUsd(m.baseOutputUsdPer1M)}`
                              : `≈ ${formatUsd(sellOut)}`}
                          </div>
                        )}
                      </div>
                      <div className="text-right">
                        <div className="text-[10px] font-medium text-slate-500">Per Request</div>
                        <div className="mt-0.5 font-semibold text-blue-700">
                          <RayPointAmount rp={rpReq} size="xs" />
                        </div>
                        {sellReq > 0 && (
                          <div className="font-mono text-[10px] text-slate-400">
                            {mode === 'admin'
                              ? `Modal ${formatUsd(m.baseRequestUsd)}`
                              : `≈ ${formatUsd(sellReq)}`}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Desktop Table View */}
        <div className="hidden max-h-[560px] overflow-auto md:block">
          <table className="w-full text-left text-sm">
            <thead className="sticky top-0 z-10 border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-600">
              <tr>
                <th className="px-4 py-3">Model</th>
                <th className="px-4 py-3">Context</th>
                <th className="px-4 py-3">Capability</th>
                {mode === 'admin' ? (
                  <>
                    <th className="px-4 py-3 text-right">Modal Input /1M</th>
                    <th className="px-4 py-3 text-right">Jual Input /1M (+{markupPercent}%)</th>
                    <th className="px-4 py-3 text-right">Modal Output /1M</th>
                    <th className="px-4 py-3 text-right">Jual Output /1M (+{markupPercent}%)</th>
                    <th className="px-4 py-3 text-right">Per Request (Jual)</th>
                  </>
                ) : (
                  <>
                    <th className="px-4 py-3 text-right">Input / 1M Token</th>
                    <th className="px-4 py-3 text-right">Output / 1M Token</th>
                    <th className="px-4 py-3 text-right">Per Request</th>
                  </>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 bg-white">
              {filtered.length === 0 ? (
                <tr>
                  <td
                    colSpan={mode === 'admin' ? 8 : 6}
                    className="px-4 py-8 text-center text-sm text-slate-500"
                  >
                    Tidak ada model yang cocok dengan pencarian Anda.
                  </td>
                </tr>
              ) : (
                filtered.map((m) => {
                  const sellIn = applyPriceMarkup(m.baseInputUsdPer1M, markupPercent);
                  const sellOut = applyPriceMarkup(m.baseOutputUsdPer1M, markupPercent);
                  const sellReq = applyPriceMarkup(m.baseRequestUsd, markupPercent);
                  const rpIn = usdToRayPoints(sellIn, usdToIdr);
                  const rpOut = usdToRayPoints(sellOut, usdToIdr);
                  const rpReq = usdToRayPoints(sellReq, usdToIdr);

                  return (
                    <tr key={m.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3">
                        <div className="flex items-start gap-2.5">
                          <ModelLogo family={m.family} modelId={m.id} size="sm" className="mt-0.5" />
                          <div>
                            <div className="flex flex-wrap items-center gap-1.5">
                              <Link
                                href={`/model/${m.id}`}
                                className="font-semibold text-slate-900 hover:text-blue-600 hover:underline"
                              >
                                {m.name}
                              </Link>
                              {m.tier === 'Budget' && (
                                <span className="rounded bg-emerald-50 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700">
                                  Budget
                                </span>
                              )}
                            </div>
                            <div className="mt-0.5 flex items-center gap-1.5">
                              <span className="font-mono text-xs text-slate-500">{m.id}</span>
                              <button
                                type="button"
                                onClick={() => handleCopyId(m.id)}
                                title="Salin Model ID"
                                className="inline-flex items-center gap-1 rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-[10px] font-medium text-slate-600 hover:bg-slate-100"
                              >
                                {copiedId === m.id ? (
                                  <>
                                    <Check className="h-2.5 w-2.5 text-emerald-600" />
                                    Tersalin
                                  </>
                                ) : (
                                  <>
                                    <Copy className="h-2.5 w-2.5" />
                                    Copy ID
                                  </>
                                )}
                              </button>
                            </div>
                            {m.note && (
                              <div className="mt-0.5 text-[11px] text-slate-500">{m.note}</div>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 font-mono text-xs text-slate-700">
                        {m.context}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-xs text-slate-600">
                        <span className="inline-flex items-center gap-1.5">
                          {m.capability === 'Supports images' ? (
                            <ImageIcon className="h-3.5 w-3.5 text-blue-600" />
                          ) : (
                            <MessageSquare className="h-3.5 w-3.5 text-slate-400" />
                          )}
                          {m.capability}
                        </span>
                      </td>

                      {mode === 'admin' ? (
                        <>
                          <td className="whitespace-nowrap px-4 py-3 text-right font-mono text-xs text-slate-500">
                            {formatUsd(m.baseInputUsdPer1M)}
                          </td>
                          <td className="whitespace-nowrap px-4 py-3 text-right font-mono text-xs">
                            <div className="font-semibold text-blue-700">{formatUsd(sellIn)}</div>
                            {rpIn > 0 && (
                              <div className="mt-0.5 flex justify-end text-[11px] text-slate-500">
                                <RayPointAmount rp={rpIn} size="xs" />
                              </div>
                            )}
                          </td>
                          <td className="whitespace-nowrap px-4 py-3 text-right font-mono text-xs text-slate-500">
                            {formatUsd(m.baseOutputUsdPer1M)}
                          </td>
                          <td className="whitespace-nowrap px-4 py-3 text-right font-mono text-xs">
                            <div className="font-semibold text-blue-700">{formatUsd(sellOut)}</div>
                            {rpOut > 0 && (
                              <div className="mt-0.5 flex justify-end text-[11px] text-slate-500">
                                <RayPointAmount rp={rpOut} size="xs" />
                              </div>
                            )}
                          </td>
                          <td className="whitespace-nowrap px-4 py-3 text-right font-mono text-xs">
                            <div className="text-slate-500 line-through">
                              {formatUsd(m.baseRequestUsd)}
                            </div>
                            <div className="mt-0.5 flex justify-end font-semibold text-slate-900">
                              <RayPointAmount rp={rpReq} size="xs" />
                            </div>
                            <div className="text-[11px] text-slate-400">≈ {formatUsd(sellReq)}</div>
                          </td>
                        </>
                      ) : (
                        <>
                          <td className="whitespace-nowrap px-4 py-3 text-right font-mono text-xs">
                            <div className="flex justify-end font-semibold text-slate-900">
                              <RayPointAmount rp={rpIn} size="xs" />
                            </div>
                            {sellIn > 0 && (
                              <div className="text-[11px] text-slate-400">≈ {formatUsd(sellIn)}</div>
                            )}
                          </td>
                          <td className="whitespace-nowrap px-4 py-3 text-right font-mono text-xs">
                            <div className="flex justify-end font-semibold text-slate-900">
                              <RayPointAmount rp={rpOut} size="xs" />
                            </div>
                            {sellOut > 0 && (
                              <div className="text-[11px] text-slate-400">≈ {formatUsd(sellOut)}</div>
                            )}
                          </td>
                          <td className="whitespace-nowrap px-4 py-3 text-right font-mono text-xs">
                            <div className="flex justify-end font-semibold text-blue-700">
                              <RayPointAmount rp={rpReq} size="xs" />
                            </div>
                            {sellReq > 0 && (
                              <div className="text-[11px] text-slate-400">≈ {formatUsd(sellReq)}</div>
                            )}
                          </td>
                        </>
                      )}
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
