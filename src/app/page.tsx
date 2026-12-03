import { headers } from 'next/headers';
import { ShieldCheck, Radio, KeyRound } from 'lucide-react';
import { Navbar } from '@/components/Navbar';
import { CodeTabs } from '@/components/CodeTabs';

async function resolveRequestOrigin(): Promise<string> {
  const hdrs = await headers();
  const host = hdrs.get('x-forwarded-host') ?? hdrs.get('host') ?? 'localhost:3000';
  const proto = hdrs.get('x-forwarded-proto') ?? (host.startsWith('localhost') ? 'http' : 'https');
  return `${proto}://${host}`;
}

export default async function HomePage() {
  const origin = await resolveRequestOrigin();

  return (
    <div className="min-h-screen bg-white text-slate-900">
      <Navbar active="docs" />

      <main className="mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-16">
        <section className="max-w-3xl">
          <div className="inline-flex items-center gap-2 rounded-full border border-blue-200 bg-blue-50 px-3 py-1 text-xs font-medium text-blue-700">
            OpenAI-Compatible API Gateway
          </div>
          <h1 className="mt-4 text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">
            Hubungkan OpenCode dan client AI Anda ke Ray AI dalam hitungan detik
          </h1>
          <p className="mt-4 text-base leading-7 text-slate-600">
            Gunakan API key pribadi berawalan <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-sm text-slate-800">ray-...</code> dari admin Geraikita untuk mengakses seluruh model AI dengan dukungan penuh streaming Server-Sent Events (SSE).
          </p>
        </section>

        <section className="mt-10 grid gap-4 sm:grid-cols-3">
          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-50 text-blue-600">
              <KeyRound className="h-4 w-4" />
            </div>
            <h2 className="mt-3 text-sm font-semibold text-slate-900">1. Siapkan Key ray-...</h2>
            <p className="mt-1.5 text-sm leading-6 text-slate-600">
              Dapatkan API key pribadi dari admin Geraikita. Simpan dengan aman di konfigurasi lokal Anda.
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-50 text-blue-600">
              <Radio className="h-4 w-4" />
            </div>
            <h2 className="mt-3 text-sm font-semibold text-slate-900">2. Arahkan Base URL</h2>
            <p className="mt-1.5 text-sm leading-6 text-slate-600">
              Set Base URL OpenAI-compatible client ke alamat <code className="font-mono text-xs text-slate-800">/v1</code> Ray AI di bawah ini.
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-50 text-blue-600">
              <ShieldCheck className="h-4 w-4" />
            </div>
            <h2 className="mt-3 text-sm font-semibold text-slate-900">3. Streaming SSE Lancar</h2>
            <p className="mt-1.5 text-sm leading-6 text-slate-600">
              Mendukung respons real-time tanpa buffering untuk OpenCode, Cursor/CLI, maupun skrip Python &amp; Node.js.
            </p>
          </div>
        </section>

        <section className="mt-12" aria-labelledby="integration-heading">
          <div className="mb-4">
            <h2 id="integration-heading" className="text-xl font-semibold text-slate-900">
              Contoh Konfigurasi &amp; Uji Koneksi
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Ganti <code className="font-mono text-slate-800">ray-YOUR_API_KEY</code> dengan API key yang Anda terima dari admin.
            </p>
          </div>

          <CodeTabs initialOrigin={origin} />
        </section>

        <section className="mt-14 grid gap-8 border-t border-slate-200 pt-10 lg:grid-cols-2">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">Endpoint yang Didukung</h2>
            <div className="mt-4 overflow-hidden rounded-xl border border-slate-200">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-600">
                  <tr>
                    <th className="px-4 py-2.5">Method</th>
                    <th className="px-4 py-2.5">Path</th>
                    <th className="px-4 py-2.5">Fungsi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 bg-white text-slate-700">
                  <tr>
                    <td className="px-4 py-2.5 font-mono text-xs font-semibold text-blue-700">GET</td>
                    <td className="px-4 py-2.5 font-mono text-xs">/v1/models</td>
                    <td className="px-4 py-2.5">Daftar seluruh model yang tersedia</td>
                  </tr>
                  <tr>
                    <td className="px-4 py-2.5 font-mono text-xs font-semibold text-emerald-700">POST</td>
                    <td className="px-4 py-2.5 font-mono text-xs">/v1/chat/completions</td>
                    <td className="px-4 py-2.5">Chat &amp; coding (streaming SSE &amp; JSON)</td>
                  </tr>
                  <tr>
                    <td className="px-4 py-2.5 font-mono text-xs font-semibold text-emerald-700">POST</td>
                    <td className="px-4 py-2.5 font-mono text-xs">/v1/responses</td>
                    <td className="px-4 py-2.5">OpenAI Responses API</td>
                  </tr>
                  <tr>
                    <td className="px-4 py-2.5 font-mono text-xs font-semibold text-emerald-700">POST</td>
                    <td className="px-4 py-2.5 font-mono text-xs">/v1/embeddings</td>
                    <td className="px-4 py-2.5">Vector embeddings teks</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          <div>
            <h2 className="text-lg font-semibold text-slate-900">Pertanyaan Umum</h2>
            <dl className="mt-4 space-y-4">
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
                  Status <code className="font-mono text-xs">403</code> menandakan key dinonaktifkan atau masa aktifnya habis, sedangkan <code className="font-mono text-xs">429</code> berarti kuota request atau token paket Anda telah tercapai. Hubungi admin Geraikita untuk perpanjangan.
                </dd>
              </div>
            </dl>
          </div>
        </section>
      </main>
    </div>
  );
}
