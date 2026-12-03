'use client';

import { useMemo, useState } from 'react';
import {
  Braces,
  Check,
  Code2,
  Copy,
  FileCode2,
  FolderOpen,
  KeyRound,
  Terminal,
  Wrench,
} from 'lucide-react';
import { ModelLogo } from '@/components/ModelLogo';
import type { ModelCatalogItem } from '@/lib/models-catalog';

export type TutorialTargetId =
  | 'opencode'
  | 'cursor_cline'
  | 'env'
  | 'python'
  | 'node'
  | 'curl';

export interface TutorialTargetSpec {
  id: TutorialTargetId;
  label: string;
  badge: string;
  whereToPut: string[];
  codeType: string;
  filename: string;
  steps: string[];
  code: string;
}

const TUTORIAL_MODELS: Array<{ id: string; name: string; family: ModelCatalogItem['family'] }> = [
  { id: 'claude-sonnet-5-5', name: 'Claude Sonnet 5.5', family: 'Claude' },
  { id: 'gpt-6-2-sol', name: 'GPT 6.2 Sol', family: 'GPT' },
  { id: 'gemini-4-hydrogen', name: 'Gemini 4 Hydrogen', family: 'Gemini' },
  { id: 'deepseek-v4.1-flash', name: 'DeepSeek V4.1 Flash', family: 'DeepSeek' },
  { id: 'qwen3-coder-480b-a35b', name: 'Qwen3 Coder 480B', family: 'Qwen' },
];

export function buildCustomerTutorialTargets(
  origin: string,
  apiKey: string,
  modelId = 'claude-sonnet-5-5'
): TutorialTargetSpec[] {
  const cleanOrigin = origin.replace(/\/+$/, '');
  const baseUrl = `${cleanOrigin}/v1`;
  const key = apiKey.trim() || 'ray-YOUR_API_KEY';

  return [
    {
      id: 'opencode',
      label: 'OpenCode',
      badge: 'Rekomendasi Coding CLI',
      whereToPut: [
        'Root folder proyek Anda: ./opencode.json',
        'Atau konfigurasi global Windows: %USERPROFILE%\\.config\\opencode\\opencode.json',
        'Atau macOS / Linux: ~/.config/opencode/opencode.json',
      ],
      codeType: 'File Konfigurasi JSON (@ai-sdk/openai-compatible)',
      filename: 'opencode.json',
      steps: [
        'Buat atau buka file opencode.json di salah satu lokasi di atas.',
        'Tempel seluruh isi JSON di bawah ini (API key dan Base URL sudah diarahkan ke Ray AI).',
        'Jalankan perintah opencode di terminal, lalu pilih model dari provider Ray AI.',
      ],
      code: JSON.stringify(
        {
          $schema: 'https://opencode.ai/config.json',
          provider: {
            'ray-ai': {
              npm: '@ai-sdk/openai-compatible',
              name: 'Ray AI',
              options: {
                baseURL: baseUrl,
                apiKey: key,
              },
              models: {
                [modelId]: { name: modelId },
                'gpt-6-2-sol': { name: 'GPT 6.2 Sol' },
                'gemini-4-hydrogen': { name: 'Gemini 4 Hydrogen' },
                'deepseek-v4.1-flash': { name: 'DeepSeek V4.1 Flash' },
              },
            },
          },
        },
        null,
        2
      ),
    },
    {
      id: 'cursor_cline',
      label: 'Cursor / Cline / Roo',
      badge: 'IDE Extension',
      whereToPut: [
        'Cursor: Settings → Models → OpenAI API Key & aktifkan "Override OpenAI Base URL"',
        'Cline / Roo Code: klik ikon Settings (gear) → API Provider: pilih "OpenAI Compatible"',
      ],
      codeType: 'Pengisian Field UI (OpenAI Compatible)',
      filename: 'Settings UI / Extension Config',
      steps: [
        'Pilih API Provider bertipe "OpenAI Compatible" di pengaturan extension IDE Anda.',
        'Isi Base URL, API Key, dan Model ID sesuai data persis di bawah.',
        'Disarankan set Request Timeout minimal 300 detik dan aktifkan Streaming (SSE).',
      ],
      code: `Provider Type : OpenAI Compatible
Base URL      : ${baseUrl}
API Key       : ${key}
Model ID      : ${modelId}
Streaming     : Enabled (SSE)
Timeout       : >= 300 seconds`,
    },
    {
      id: 'env',
      label: '.env / Next.js',
      badge: 'Backend & Vercel',
      whereToPut: [
        'Root folder aplikasi web/backend Anda: .env atau .env.local',
        'Atau dashboard hosting (Vercel / Railway / Docker): menu Environment Variables',
      ],
      codeType: 'Environment Variables (.env)',
      filename: '.env.local',
      steps: [
        'Tempel 3 baris variabel berikut ke file .env / .env.local proyek Anda.',
        'SDK resmi OpenAI atau AI SDK otomatis membaca OPENAI_BASE_URL dan OPENAI_API_KEY.',
        'Jangan pernah commit file .env asli ke repository Git publik.',
      ],
      code: `OPENAI_BASE_URL="${baseUrl}"
OPENAI_API_KEY="${key}"
RAY_AI_MODEL="${modelId}"`,
    },
    {
      id: 'python',
      label: 'Python SDK',
      badge: 'Script & Bot',
      whereToPut: [
        'File kode Python Anda, misalnya app.py, main.py, atau agent.py',
        'Install library resmi terlebih dahulu: pip install openai',
      ],
      codeType: 'Kode Python (library openai resmi)',
      filename: 'main.py',
      steps: [
        'Pastikan library openai sudah terpasang: pip install openai.',
        'Buat file main.py dan tempel kode di bawah ini.',
        'Jalankan dengan perintah: python main.py',
      ],
      code: `from openai import OpenAI

client = OpenAI(
    base_url="${baseUrl}",
    api_key="${key}",
    timeout=300.0,
)

stream = client.chat.completions.create(
    model="${modelId}",
    messages=[{"role": "user", "content": "Halo Ray AI!"}],
    stream=True,
)

for chunk in stream:
    delta = chunk.choices[0].delta.content
    if delta:
        print(delta, end="", flush=True)`,
    },
    {
      id: 'node',
      label: 'Node.js / TS',
      badge: 'Web & API',
      whereToPut: [
        'File JavaScript/TypeScript Anda, misalnya index.mjs atau app/api/chat/route.ts',
        'Install library resmi terlebih dahulu: npm install openai',
      ],
      codeType: 'Kode TypeScript / JavaScript (ESM)',
      filename: 'index.mjs',
      steps: [
        'Install SDK resmi OpenAI: npm install openai.',
        'Salin kode berikut ke file JavaScript/TypeScript Anda.',
        'Jalankan dengan node index.mjs atau panggil dari backend Anda.',
      ],
      code: `import OpenAI from "openai";

const client = new OpenAI({
  baseURL: "${baseUrl}",
  apiKey: "${key}",
  timeout: 300_000,
});

const stream = await client.chat.completions.create({
  model: "${modelId}",
  messages: [{ role: "user", content: "Halo Ray AI!" }],
  stream: true,
});

for await (const chunk of stream) {
  process.stdout.write(chunk.choices[0]?.delta?.content ?? "");
}`,
    },
    {
      id: 'curl',
      label: 'PowerShell / cURL',
      badge: 'Uji Koneksi',
      whereToPut: [
        'Buka langsung terminal PowerShell (Windows) atau Bash/Terminal (macOS/Linux)',
        'Cocok untuk memastikan API key langsung aktif dalam 5 detik',
      ],
      codeType: 'Perintah Terminal HTTP POST (/v1/chat/completions)',
      filename: 'terminal',
      steps: [
        'Salin perintah di bawah dan tempel langsung di terminal Anda.',
        'Jika berhasil, Anda akan langsung menerima respons JSON dari model AI.',
        'Untuk cek sisa kuota via terminal, panggil GET /v1/balance dengan Bearer token yang sama.',
      ],
      code: `# Windows PowerShell / Terminal
curl.exe -s ${baseUrl}/chat/completions \`
  -H "Authorization: Bearer ${key}" \`
  -H "Content-Type: application/json" \`
  -d '{"model":"${modelId}","messages":[{"role":"user","content":"Balas singkat: OK"}],"max_tokens":32}'`,
    },
  ];
}

interface CustomerIntegrationTutorialProps {
  initialOrigin: string;
  activeRawKey?: string | null;
}

export function CustomerIntegrationTutorial({
  initialOrigin,
  activeRawKey,
}: CustomerIntegrationTutorialProps) {
  const [targetId, setTargetId] = useState<TutorialTargetId>('opencode');
  const [selectedModel, setSelectedModel] = useState<string>('claude-sonnet-5-5');
  const [manualKey, setManualKey] = useState<string>('');
  const [copiedKey, setCopiedKey] = useState<'code' | 'baseUrl' | null>(null);

  const effectiveKey = manualKey.trim() || activeRawKey?.trim() || 'ray-YOUR_API_KEY';
  const hasRealKey = effectiveKey !== 'ray-YOUR_API_KEY';
  const cleanOrigin = initialOrigin.replace(/\/+$/, '');
  const baseUrl = `${cleanOrigin}/v1`;

  const targets = useMemo(
    () => buildCustomerTutorialTargets(initialOrigin, effectiveKey, selectedModel),
    [initialOrigin, effectiveKey, selectedModel]
  );

  const activeTarget = targets.find((t) => t.id === targetId) ?? targets[0];

  const handleCopy = async (text: string, type: 'code' | 'baseUrl') => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(type);
      setTimeout(() => setCopiedKey(null), 1600);
    } catch {
      // Ignore clipboard failure
    }
  };

  return (
    <div className="space-y-5">
      {/* Live key helper bar */}
      <div className="rounded-xl border border-blue-200 bg-blue-50/60 p-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-xs font-semibold text-blue-900">
              <KeyRound className="h-4 w-4 text-blue-600" />
              {activeRawKey && !manualKey.trim()
                ? 'API key yang baru Anda buat otomatis diisikan ke semua contoh di bawah!'
                : 'Masukkan API key ray-... Anda untuk pratinjau kode siap pakai (opsional)'}
            </div>
            <p className="mt-0.5 text-[11px] text-blue-800/80">
              Base URL Gateway:{' '}
              <code className="break-all font-mono font-semibold">{baseUrl}</code>
            </p>
          </div>

          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <input
              type="text"
              value={manualKey}
              onChange={(e) => setManualKey(e.target.value)}
              placeholder={activeRawKey ? activeRawKey : 'Tempel ray-... Anda (opsional)'}
              aria-label="API Key untuk pratinjau tutorial"
              className="w-full rounded-lg border border-blue-200 bg-white px-3 py-1.5 font-mono text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none sm:w-64"
            />
            <button
              type="button"
              onClick={() => handleCopy(baseUrl, 'baseUrl')}
              className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-lg border border-blue-200 bg-white px-3 py-1.5 text-xs font-semibold text-blue-700 hover:bg-blue-50"
            >
              {copiedKey === 'baseUrl' ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-600" />
                  Base URL Tersalin
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" />
                  Salin Base URL
                </>
              )}
            </button>
          </div>
        </div>

        {/* Model Selector Pills */}
        <div className="mt-3 flex flex-nowrap items-center gap-1.5 overflow-x-auto pt-1 sm:flex-wrap sm:overflow-visible">
          <span className="shrink-0 text-[11px] font-semibold text-slate-600">Pilih model contoh:</span>
          {TUTORIAL_MODELS.map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => setSelectedModel(m.id)}
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-medium transition-colors ${
                selectedModel === m.id
                  ? 'bg-slate-900 text-white'
                  : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              <ModelLogo family={m.family} modelId={m.id} size="xs" bare />
              <span>{m.name}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Target Client Tabs */}
      <div className="flex flex-nowrap gap-1.5 overflow-x-auto pb-1 sm:flex-wrap sm:overflow-visible sm:pb-0">
        {targets.map((t) => {
          const Icon =
            t.id === 'opencode'
              ? FileCode2
              : t.id === 'cursor_cline'
                ? Wrench
                : t.id === 'env'
                  ? FolderOpen
                  : t.id === 'curl'
                    ? Terminal
                    : t.id === 'node'
                      ? Code2
                      : Braces;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTargetId(t.id)}
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors sm:text-sm ${
                targetId === t.id
                  ? 'bg-blue-600 text-white shadow-2xs'
                  : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              <Icon className="h-4 w-4" />
              <span>{t.label}</span>
            </button>
          );
        })}
      </div>

      {/* Active Target Guide Card */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
        <div className="grid gap-4 border-b border-slate-200 bg-slate-50/70 p-4 sm:grid-cols-2 sm:p-5">
          <div>
            <div className="flex items-center gap-2">
              <FolderOpen className="h-4 w-4 text-blue-600" />
              <h3 className="text-xs font-bold tracking-wide text-slate-800 uppercase">
                Taruh di Mana?
              </h3>
              <span className="rounded bg-blue-100 px-2 py-0.5 text-[10px] font-semibold text-blue-800">
                {activeTarget.badge}
              </span>
            </div>
            <ul className="mt-2 space-y-1.5 text-xs leading-5 text-slate-700">
              {activeTarget.whereToPut.map((loc) => (
                <li key={loc} className="flex items-start gap-1.5">
                  <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-blue-600" />
                  <span className="break-words">{loc}</span>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <div className="flex items-center gap-2">
              <FileCode2 className="h-4 w-4 text-indigo-600" />
              <h3 className="text-xs font-bold tracking-wide text-slate-800 uppercase">
                Jenis Kode &amp; Cara Pasang
              </h3>
            </div>
            <p className="mt-1.5 text-xs font-semibold text-indigo-700">{activeTarget.codeType}</p>
            <ol className="mt-1.5 list-decimal space-y-1 pl-4 text-xs leading-5 text-slate-600">
              {activeTarget.steps.map((step) => (
                <li key={step}>{step}</li>
              ))}
            </ol>
          </div>
        </div>

        {/* Code Preview & Copy */}
        <div className="bg-slate-950 text-slate-100">
          <div className="flex items-center justify-between gap-2 border-b border-slate-800 bg-slate-900/90 px-4 py-2.5">
            <div className="flex min-w-0 items-center gap-2">
              <span className="truncate font-mono text-xs font-medium text-slate-300">
                {activeTarget.filename}
              </span>
              {hasRealKey && (
                <span className="shrink-0 rounded bg-emerald-500/20 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-300">
                  Key Terisi
                </span>
              )}
            </div>
            <button
              type="button"
              onClick={() => handleCopy(activeTarget.code, 'code')}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-3 py-1 text-xs font-semibold text-white hover:bg-slate-700"
            >
              {copiedKey === 'code' ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-400" />
                  Kode Tersalin
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5 text-slate-300" />
                  Salin Kode
                </>
              )}
            </button>
          </div>

          <pre className="overflow-x-auto p-4 font-mono text-xs leading-6 text-slate-100 sm:p-5 sm:text-[13px]">
            <code>{activeTarget.code}</code>
          </pre>
        </div>
      </div>
    </div>
  );
}
