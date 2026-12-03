import Link from 'next/link';
import { headers } from 'next/headers';
import { notFound } from 'next/navigation';
import { ArrowLeft, Image as ImageIcon, MessageSquare } from 'lucide-react';
import { Navbar } from '@/components/Navbar';
import { CodeTabs } from '@/components/CodeTabs';
import { ModelCostEstimator } from '@/components/ModelCostEstimator';
import {
  DEFAULT_MARKUP_PERCENT,
  DEFAULT_USD_TO_IDR,
  applyPriceMarkup,
  formatIdrFromUsd,
  formatUsd,
  getModelById,
  getSimilarModels,
} from '@/lib/models-catalog';

async function resolveRequestOrigin(): Promise<string> {
  const hdrs = await headers();
  const host = hdrs.get('x-forwarded-host') ?? hdrs.get('host') ?? 'localhost:3000';
  const proto = hdrs.get('x-forwarded-proto') ?? (host.startsWith('localhost') ? 'http' : 'https');
  return `${proto}://${host}`;
}

export default async function ModelDetailPage(props: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await props.params;
  const model = getModelById(decodeURIComponent(id));
  if (!model) {
    notFound();
  }

  const origin = await resolveRequestOrigin();
  const sellIn = applyPriceMarkup(model.baseInputUsdPer1M, DEFAULT_MARKUP_PERCENT);
  const sellOut = applyPriceMarkup(model.baseOutputUsdPer1M, DEFAULT_MARKUP_PERCENT);
  const sellReq = applyPriceMarkup(model.baseRequestUsd, DEFAULT_MARKUP_PERCENT);
  const similar = getSimilarModels(model, 4);

  return (
    <div className="min-h-screen bg-white text-slate-900">
      <Navbar active="docs" />

      <main className="mx-auto max-w-5xl space-y-8 px-4 py-10 sm:px-6">
        <Link
          href="/#models"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900"
        >
          <ArrowLeft className="h-4 w-4" />
          Kembali ke Katalog Model
        </Link>

        <section className="rounded-2xl border border-slate-200 bg-white p-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-md bg-blue-50 px-2.5 py-0.5 text-xs font-semibold text-blue-700">
                  {model.family}
                </span>
                <span className="rounded-md bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
                  Active
                </span>
                {model.tier === 'Budget' && (
                  <span className="rounded-md bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-700">
                    Budget Model
                  </span>
                )}
              </div>
              <h1 className="mt-3 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
                {model.name}
              </h1>
              <code className="mt-1 inline-block font-mono text-sm text-slate-500">
                {model.id}
              </code>
              {model.note && <p className="mt-2 text-sm text-slate-600">{model.note}</p>}
            </div>

            <div className="flex flex-wrap gap-3 text-xs text-slate-600">
              <div className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5">
                <div className="text-slate-500">Context Window</div>
                <div className="mt-0.5 font-mono text-sm font-bold text-slate-900">
                  {model.context}
                </div>
              </div>
              <div className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5">
                <div className="text-slate-500">Capability</div>
                <div className="mt-0.5 inline-flex items-center gap-1.5 font-semibold text-slate-900">
                  {model.capability === 'Supports images' ? (
                    <ImageIcon className="h-3.5 w-3.5 text-blue-600" />
                  ) : (
                    <MessageSquare className="h-3.5 w-3.5 text-slate-400" />
                  )}
                  {model.capability}
                </div>
              </div>
            </div>
          </div>

          <div className="mt-6 grid gap-4 border-t border-slate-200 pt-6 sm:grid-cols-3">
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
              <div className="text-xs font-medium text-slate-500">Input / 1M Token</div>
              <div className="mt-1 font-mono text-xl font-bold text-slate-900">
                {formatUsd(sellIn)}
              </div>
              {sellIn > 0 && (
                <div className="text-xs text-slate-500">
                  {formatIdrFromUsd(sellIn, DEFAULT_USD_TO_IDR)}
                </div>
              )}
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
              <div className="text-xs font-medium text-slate-500">Output / 1M Token</div>
              <div className="mt-1 font-mono text-xl font-bold text-slate-900">
                {formatUsd(sellOut)}
              </div>
              {sellOut > 0 && (
                <div className="text-xs text-slate-500">
                  {formatIdrFromUsd(sellOut, DEFAULT_USD_TO_IDR)}
                </div>
              )}
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
              <div className="text-xs font-medium text-slate-500">Biaya per Request</div>
              <div className="mt-1 font-mono text-xl font-bold text-blue-700">
                {formatUsd(sellReq)}
              </div>
              {sellReq > 0 && (
                <div className="text-xs text-slate-500">
                  {formatIdrFromUsd(sellReq, DEFAULT_USD_TO_IDR)}
                </div>
              )}
            </div>
          </div>
        </section>

        <ModelCostEstimator model={model} />

        <section className="space-y-4">
          <h2 className="text-lg font-semibold text-slate-900">
            Panggil {model.name} via API
          </h2>
          <CodeTabs initialOrigin={origin} modelId={model.id} />
        </section>

        {similar.length > 0 && (
          <section className="border-t border-slate-200 pt-8">
            <h2 className="text-base font-semibold text-slate-900">Model Serupa Lainnya</h2>
            <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {similar.map((item) => (
                <Link
                  key={item.id}
                  href={`/model/${item.id}`}
                  className="rounded-xl border border-slate-200 bg-white p-4 transition-colors hover:border-blue-300 hover:bg-blue-50/30"
                >
                  <div className="font-semibold text-slate-900">{item.name}</div>
                  <div className="mt-0.5 font-mono text-xs text-slate-500">{item.id}</div>
                  <div className="mt-2 font-mono text-xs font-semibold text-blue-700">
                    {formatUsd(applyPriceMarkup(item.baseRequestUsd))} / req
                  </div>
                </Link>
              ))}
            </div>
          </section>
        )}
      </main>
    </div>
  );
}
