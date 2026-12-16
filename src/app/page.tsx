import Link from 'next/link';
import { headers } from 'next/headers';
import { Layers, Radio, PlugZap, ArrowRight } from 'lucide-react';
import { Navbar } from '@/components/Navbar';
import { CodeTabs } from '@/components/CodeTabs';
import { HeroCodeTerminal } from '@/components/HeroCodeTerminal';
import { ModelCatalogTable } from '@/components/ModelCatalogTable';
import { ModelLogo, type ModelFamily } from '@/components/ModelLogo';
import { RayPointAmount, RayPointCoin } from '@/components/RayPointBadge';
import {
  DEFAULT_MARKUP_PERCENT,
  DEFAULT_USD_TO_IDR,
  applyPriceMarkup,
  formatUsd,
  getPopularModels,
  usdToRayPoints,
} from '@/lib/models-catalog';

const FEATURED_PROVIDERS: Array<{ family: ModelFamily; label: string }> = [
  { family: 'Claude', label: 'Claude' },
  { family: 'GPT', label: 'OpenAI GPT' },
  { family: 'Gemini', label: 'Gemini' },
  { family: 'DeepSeek', label: 'DeepSeek' },
  { family: 'Qwen', label: 'Qwen' },
  { family: 'GLM', label: 'GLM' },
  { family: 'Kimi', label: 'Kimi' },
  { family: 'MiniMax', label: 'MiniMax' },
  { family: 'Mistral', label: 'Mistral' },
];

const SUPPORTED_ENDPOINTS = [
  { method: 'GET', path: '/v1/models', desc: 'Daftar seluruh model AI yang tersedia' },
  { method: 'GET', path: '/v1/balance', desc: 'Cek sisa kuota request & token key' },
  { method: 'POST', path: '/v1/chat/completions', desc: 'Chat & coding (streaming SSE & JSON)' },
  { method: 'POST', path: '/v1/responses', desc: 'OpenAI Responses API' },
  { method: 'POST', path: '/v1/embeddings', desc: 'Vector embeddings teks' },
];

async function resolveRequestOrigin(): Promise<string> {
  const hdrs = await headers();
  const host = hdrs.get('x-forwarded-host') ?? hdrs.get('host') ?? 'localhost:3000';
  const proto = hdrs.get('x-forwarded-proto') ?? (host.startsWith('localhost') ? 'http' : 'https');
  return `${proto}://${host}`;
}

export default async function HomePage() {
  const origin = await resolveRequestOrigin();
  const popularModels = getPopularModels();

  return (
    <div className="min-h-screen bg-white text-slate-900">
      <Navbar active="docs" />

      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-14">
        <section className="grid items-center gap-8 lg:grid-cols-12 lg:gap-10">
          <div className="lg:col-span-6">
            <div className="inline-flex items-center gap-2 rounded-full border border-blue-200 bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-700">
              Endpoint Kompatibel OpenAI · by Ratechs
            </div>
            <h1 className="mt-4 text-3xl font-bold tracking-tight text-slate-900 sm:text-5xl sm:leading-[1.12]">
              Satu API untuk semua model AI terbaik.
            </h1>
            <p className="mt-4 text-base leading-7 text-slate-600 sm:text-lg">
              Claude, GPT, Gemini, DeepSeek, Qwen, Kimi, dan GLM lewat satu base URL <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-sm text-slate-800">/v1</code> dengan key <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-sm text-slate-800">ray-...</code> dan top up QRIS praktis.
            </p>

            <div className="mt-6 flex flex-col gap-2.5 sm:mt-7 sm:flex-row sm:flex-wrap sm:items-center sm:gap-3">
              <Link
                href="/register"
                className="rounded-xl bg-blue-600 px-5 py-3 text-center text-sm font-semibold text-white shadow-xs transition-colors hover:bg-blue-700"
              >
                Buat API key gratis
              </Link>
              <Link
                href="/#models"
                className="rounded-xl border border-slate-300 bg-white px-5 py-3 text-center text-sm font-semibold text-slate-800 transition-colors hover:bg-slate-50"
              >
                Lihat harga
              </Link>
              <Link
                href="/cek-saldo"
                className="rounded-xl border border-transparent px-4 py-2.5 text-center text-sm font-semibold text-slate-600 transition-colors hover:bg-slate-50 hover:text-slate-900 sm:py-3"
              >
                Cek kuota key
              </Link>
            </div>

            <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-slate-600">
              <span className="inline-flex items-center gap-1.5">
                <RayPointCoin size="xs" />
                <strong>1 RP = Rp 1</strong> isi ulang Ray-Point
              </span>
              <span>
                <strong>79+</strong> model aktif
              </span>
              <span>
                <strong>Streaming SSE</strong> real-time
              </span>
            </div>

            <div className="mt-5 flex flex-wrap items-center gap-2">
              {FEATURED_PROVIDERS.map((p) => (
                <span
                  key={p.family}
                  className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50/80 px-2.5 py-1 text-xs font-medium text-slate-700"
                >
                  <ModelLogo family={p.family} size="xs" bare />
                  {p.label}
                </span>
              ))}
            </div>
          </div>

          <div className="min-w-0 lg:col-span-6">
            <HeroCodeTerminal initialOrigin={origin} />
          </div>
        </section>

        <section className="mt-12 grid gap-4 sm:mt-14 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-50 text-blue-600">
              <Layers className="h-4 w-4" />
            </div>
            <h2 className="mt-3.5 text-sm font-semibold text-slate-900">
              79+ Model dalam Satu Key
            </h2>
            <p className="mt-1.5 text-sm leading-6 text-slate-600">
              Claude, GPT, Gemini, DeepSeek, Qwen, Kimi, hingga GLM dalam satu API key terpadu.
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-50 text-blue-600">
              <Radio className="h-4 w-4" />
            </div>
            <h2 className="mt-3.5 text-sm font-semibold text-slate-900">
              Streaming SSE Real-Time
            </h2>
            <p className="mt-1.5 text-sm leading-6 text-slate-600">
              Token mengalir langsung tanpa jeda buffering untuk sesi coding yang responsif di IDE maupun CLI.
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-50 text-blue-600">
              <PlugZap className="h-4 w-4" />
            </div>
            <h2 className="mt-3.5 text-sm font-semibold text-slate-900">
              Drop-In OpenAI Compatible
            </h2>
            <p className="mt-1.5 text-sm leading-6 text-slate-600">
              Langsung kompatibel dengan OpenCode, Cursor, Cline, serta library resmi Python dan Node.js.
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-amber-50">
              <RayPointCoin size="md" />
            </div>
            <h2 className="mt-3.5 text-sm font-semibold text-slate-900">
              Top Up QRIS → Ray-Point (RP)
            </h2>
            <p className="mt-1.5 text-sm leading-6 text-slate-600">
              Isi saldo QRIS dari bank/e-wallet mana saja (1 RP = Rp 1) dan pakai untuk seluruh model tanpa hangus.
            </p>
          </div>
        </section>

        {/* Popular Models Grid */}
        <section className="mt-14">
          <div className="mb-4 flex items-center justify-between gap-2">
            <div>
              <h2 className="text-xl font-semibold text-slate-900">Model Populer</h2>
              <p className="mt-0.5 text-sm text-slate-600">
                Klik model untuk kalkulator estimasi biaya dan contoh kode siap pakai.
              </p>
            </div>
            <a
              href="#models"
              className="inline-flex shrink-0 items-center gap-1 text-sm font-semibold text-blue-600 hover:text-blue-700"
            >
              Lihat semua
              <ArrowRight className="h-4 w-4" />
            </a>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {popularModels.map((m) => {
              const sellReq = applyPriceMarkup(m.baseRequestUsd, DEFAULT_MARKUP_PERCENT);
              const rpReq = usdToRayPoints(sellReq, DEFAULT_USD_TO_IDR);
              return (
                <Link
                  key={m.id}
                  href={`/model/${m.id}`}
                  className="rounded-2xl border border-slate-200 bg-white p-4 transition-colors hover:border-blue-300 hover:bg-blue-50/30"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <ModelLogo family={m.family} modelId={m.id} size="sm" />
                      <span className="rounded bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700">
                        {m.family}
                      </span>
                    </div>
                    <span className="font-mono text-xs text-slate-500">{m.context}</span>
                  </div>
                  <div className="mt-2.5 font-semibold text-slate-900">{m.name}</div>
                  <div className="mt-0.5 truncate font-mono text-xs text-slate-500">{m.id}</div>
                  <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-2.5 font-mono text-xs">
                    <RayPointAmount
                      rp={rpReq}
                      size="xs"
                      suffix=" / req"
                      className="font-semibold text-blue-700"
                    />
                    <span className="text-slate-400">≈ {formatUsd(sellReq)}</span>
                  </div>
                </Link>
              );
            })}
          </div>
        </section>

        {/* Mulai dalam 2 menit */}
        <section className="mt-12 rounded-2xl border border-slate-200 bg-slate-50/60 p-5 sm:p-7">
          <h2 className="text-lg font-bold tracking-tight text-slate-900 sm:text-xl">
            Mulai dalam 2 menit
          </h2>
          <div className="mt-4 grid gap-4 md:grid-cols-3">
            <div className="flex items-start gap-3">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-blue-600 text-xs font-bold text-white">
                1
              </span>
              <div className="min-w-0">
                <div className="text-sm font-semibold text-slate-900">
                  Daftar &amp; buat API key
                </div>
                <p className="mt-0.5 text-xs leading-5 text-slate-600">
                  Buat akun gratis lewat Google, OTP Email, atau password. Key diawali <code className="font-mono text-slate-800">ray-</code>.
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-blue-600 text-xs font-bold text-white">
                2
              </span>
              <div className="min-w-0">
                <div className="text-sm font-semibold text-slate-900">Ganti base URL</div>
                <p className="mt-0.5 break-all text-xs leading-5 text-slate-600">
                  Arahkan <code className="font-mono text-slate-800">{origin}/v1</code> di OpenCode, Cursor, SDK, atau <code className="font-mono">.env</code>.
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-blue-600 text-xs font-bold text-white">
                3
              </span>
              <div className="min-w-0">
                <div className="text-sm font-semibold text-slate-900">Kirim request</div>
                <p className="mt-0.5 text-xs leading-5 text-slate-600">
                  Pilih model, pemakaian request &amp; token tercatat real-time di dashboard Anda.
                </p>
              </div>
            </div>
          </div>

          <div className="mt-5 flex flex-col gap-2.5 sm:flex-row sm:items-center">
            <Link
              href="/register"
              className="rounded-xl bg-blue-600 px-5 py-2.5 text-center text-sm font-semibold text-white shadow-2xs transition-colors hover:bg-blue-700"
            >
              Buat API key
            </Link>
            <Link
              href="/store"
              className="rounded-xl border border-blue-200 bg-blue-50 px-4 py-2.5 text-center text-sm font-semibold text-blue-700 transition-colors hover:bg-blue-100 sm:py-3"
            >
              Marketplace Produk Digital →
            </Link>
          </div>
        </section>

        {/* Ray Store Marketplace Promo Strip */}
        <section className="mt-12 flex flex-col justify-between gap-4 rounded-2xl border border-indigo-200 bg-linear-to-r from-indigo-50 via-blue-50 to-white p-5 sm:flex-row sm:items-center sm:p-6">
          <div>
            <span className="inline-flex rounded-full bg-indigo-100 px-2.5 py-0.5 text-[11px] font-bold text-indigo-700">
              BARU · Ray AI Official Store
            </span>
            <h2 className="mt-2 text-lg font-bold text-slate-900 sm:text-xl">
              Belanja Akun AI Private, CapCut, Canva Pro, hingga RDP VPS via QRIS
            </h2>
            <p className="mt-1 text-xs leading-5 text-slate-600 sm:text-sm">
              Checkout langsung menggunakan QRIS tanpa ribet, pantau pengiriman di <code className="font-mono">/cek-invoice</code>, lengkap dengan perlindungan garansi aktif.
            </p>
          </div>
          <div className="flex shrink-0 flex-col gap-2 sm:flex-row">
            <Link
              href="/store"
              className="rounded-xl bg-indigo-600 px-5 py-2.5 text-center text-sm font-semibold text-white shadow-2xs transition-colors hover:bg-indigo-700"
            >
              Buka Marketplace
            </Link>
            <Link
              href="/cek-invoice"
              className="rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-center text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              Cek Invoice
            </Link>
          </div>
        </section>

        <section id="models" className="mt-14 scroll-mt-20" aria-labelledby="models-heading">
          <div className="mb-4">
            <h2 id="models-heading" className="text-xl font-semibold text-slate-900">
              Daftar Model &amp; Harga Ray AI
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Transparan per 1M token dan per request—semua model dapat dipanggil menggunakan satu API key <code className="font-mono text-slate-800">ray-...</code>.
            </p>
          </div>

          <ModelCatalogTable mode="public" />
        </section>

        <section id="integrasi" className="mt-14 scroll-mt-20" aria-labelledby="integration-heading">
          <div className="mb-4">
            <h2 id="integration-heading" className="text-xl font-semibold text-slate-900">
              Panduan Integrasi Cepat
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Salin Base URL di bawah ini dan ganti <code className="font-mono text-slate-800">ray-YOUR_API_KEY</code> dengan API key dari dashboard Anda.
            </p>
          </div>

          <CodeTabs initialOrigin={origin} />
        </section>

        <section className="mt-14 grid gap-8 border-t border-slate-200 pt-10 lg:grid-cols-2">
          <div id="endpoint" className="scroll-mt-20">
            <h2 className="text-lg font-semibold text-slate-900">Endpoint yang Didukung</h2>

            {/* Mobile Endpoint Cards */}
            <div className="mt-4 space-y-2.5 sm:hidden">
              {SUPPORTED_ENDPOINTS.map((ep) => (
                <div
                  key={ep.path}
                  className="rounded-xl border border-slate-200 bg-white p-3.5"
                >
                  <div className="flex items-center gap-2">
                    <span
                      className={`rounded px-1.5 py-0.5 font-mono text-[11px] font-semibold ${
                        ep.method === 'GET'
                          ? 'bg-blue-50 text-blue-700'
                          : 'bg-emerald-50 text-emerald-700'
                      }`}
                    >
                      {ep.method}
                    </span>
                    <code className="break-all font-mono text-xs font-medium text-slate-900">
                      {ep.path}
                    </code>
                  </div>
                  <p className="mt-1.5 text-xs text-slate-600">{ep.desc}</p>
                </div>
              ))}
            </div>

            {/* Desktop Endpoint Table */}
            <div className="mt-4 hidden overflow-x-auto rounded-xl border border-slate-200 sm:block">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-600">
                  <tr>
                    <th className="px-4 py-2.5">Method</th>
                    <th className="px-4 py-2.5">Path</th>
                    <th className="px-4 py-2.5">Fungsi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 bg-white text-slate-700">
                  {SUPPORTED_ENDPOINTS.map((ep) => (
                    <tr key={ep.path}>
                      <td
                        className={`px-4 py-2.5 font-mono text-xs font-semibold ${
                          ep.method === 'GET' ? 'text-blue-700' : 'text-emerald-700'
                        }`}
                      >
                        {ep.method}
                      </td>
                      <td className="whitespace-nowrap px-4 py-2.5 font-mono text-xs">{ep.path}</td>
                      <td className="px-4 py-2.5">{ep.desc}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div id="faq" className="scroll-mt-20">
            <h2 className="text-lg font-semibold text-slate-900">Pertanyaan Umum</h2>
            <dl className="mt-4 space-y-4">
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                <dt className="text-sm font-semibold text-slate-900">
                  Bagaimana cara mulai berlangganan dan membuat API key?
                </dt>
                <dd className="mt-1 text-sm leading-6 text-slate-600">
                  Klik <Link href="/register" className="font-semibold text-blue-600">Daftar</Link>, lakukan pembayaran kuota via QRIS di dashboard akun Anda, lalu buat API key <code className="font-mono text-xs">ray-...</code> secara langsung.
                </dd>
              </div>
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                <dt className="text-sm font-semibold text-slate-900">
                  Di mana menaruh file opencode.json?
                </dt>
                <dd className="mt-1 text-sm leading-6 text-slate-600">
                  Simpan di folder root proyek Anda sebagai <code className="font-mono text-xs">opencode.json</code>, atau di konfigurasi global OpenCode (<code className="font-mono text-xs">~/.config/opencode/opencode.json</code>).
                </dd>
              </div>
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                <dt className="text-sm font-semibold text-slate-900">
                  Kenapa muncul error 403 atau 429?
                </dt>
                <dd className="mt-1 text-sm leading-6 text-slate-600">
                  Status <code className="font-mono text-xs">403</code> menandakan key nonaktif atau masa aktifnya habis, sedangkan <code className="font-mono text-xs">429</code> berarti kuota paket Anda telah tercapai. Lakukan top up via QRIS di dashboard untuk melanjutkan pemakaian.
                </dd>
              </div>
            </dl>
          </div>
        </section>
      </main>

      <footer className="border-t border-slate-200 bg-slate-50/70">
        <div className="mx-auto grid max-w-6xl gap-6 px-4 py-10 text-xs text-slate-500 sm:grid-cols-3 sm:px-6">
          <div>
            <div className="font-semibold text-slate-900">Ray AI by Ratechs</div>
            <p className="mt-1.5 leading-5">
              Platform API All-Model OpenAI-Compatible dengan streaming SSE real-time dan pembayaran QRIS instan.
            </p>
          </div>
          <div>
            <div className="font-semibold text-slate-900">Produk &amp; Developer</div>
            <ul className="mt-2 space-y-1.5">
              <li><Link href="/store" className="hover:text-slate-800">Marketplace Produk Digital</Link></li>
              <li><Link href="/#models" className="hover:text-slate-800">Model &amp; Harga API</Link></li>
              <li><Link href="/#integrasi" className="hover:text-slate-800">Panduan Integrasi</Link></li>
              <li><Link href="/cek-invoice" className="hover:text-slate-800">Cek Invoice Order</Link></li>
              <li><Link href="/klaim-garansi" className="hover:text-slate-800">Klaim Garansi</Link></li>
              <li><Link href="/cek-saldo" className="hover:text-slate-800">Cek Kuota Key</Link></li>
              <li><Link href="/status" className="hover:text-slate-800">Status Layanan</Link></li>
            </ul>
          </div>
          <div>
            <div className="font-semibold text-slate-900">Akun &amp; Kebijakan</div>
            <ul className="mt-2 space-y-1.5">
              <li><Link href="/login" className="hover:text-slate-800">Login</Link></li>
              <li><Link href="/register" className="hover:text-slate-800">Daftar Akun</Link></li>
              <li><Link href="/privacy-policy" className="hover:text-slate-800">Privacy Policy</Link></li>
            </ul>
          </div>
        </div>
      </footer>
    </div>
  );
}
