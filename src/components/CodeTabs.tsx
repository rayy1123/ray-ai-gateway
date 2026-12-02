'use client';

import { useEffect, useState } from 'react';
import { Check, Copy, Terminal, FileJson, Code2 } from 'lucide-react';

export interface DocSnippets {
  baseUrl: string;
  opencode: string;
  curl: string;
  powershell: string;
}

export function buildDocSnippets(origin: string): DocSnippets {
  const cleanOrigin = origin.replace(/\/+$/, '');
  const baseUrl = `${cleanOrigin}/v1`;

  const opencode = JSON.stringify(
    {
      $schema: 'https://opencode.ai/config.json',
      provider: {
        'ray-ai': {
          npm: '@ai-sdk/openai-compatible',
          name: 'Ray AI (Geraikita)',
          options: {
            baseURL: baseUrl,
            apiKey: 'ray-YOUR_API_KEY',
          },
          models: {
            'gpt-4o': {
              name: 'GPT-4o',
            },
          },
        },
      },
    },
    null,
    2
  );

  const curl = `# 1. Cek daftar model yang tersedia
curl -s ${baseUrl}/models \\
  -H "Authorization: Bearer ray-YOUR_API_KEY"

# 2. Tes chat completions dengan streaming SSE
curl -N ${baseUrl}/chat/completions \\
  -H "Content-Type: application/json" \\
  -H "Authorization: Bearer ray-YOUR_API_KEY" \\
  -d '{
    "model": "gpt-4o",
    "stream": true,
    "messages": [
      { "role": "user", "content": "Halo Ray AI, tes koneksi!" }
    ]
  }'`;

  const powershell = `# 1. Cek daftar model dengan PowerShell (Invoke-RestMethod)
$headers = @{
  "Authorization" = "Bearer ray-YOUR_API_KEY"
  "Content-Type"  = "application/json"
}
Invoke-RestMethod -Uri "${baseUrl}/models" -Headers $headers -Method Get

# 2. Tes chat non-streaming
$body = @{
  model = "gpt-4o"
  messages = @(
    @{ role = "user"; content = "Halo Ray AI dari PowerShell!" }
  )
} | ConvertTo-Json -Depth 4

Invoke-RestMethod -Uri "${baseUrl}/chat/completions" -Headers $headers -Method Post -Body $body

# 3. Tes streaming SSE di Windows menggunakan curl.exe
curl.exe -N "${baseUrl}/chat/completions" \`
  -H "Content-Type: application/json" \`
  -H "Authorization: Bearer ray-YOUR_API_KEY" \`
  -d '{"model":"gpt-4o","stream":true,"messages":[{"role":"user","content":"Tes stream SSE"}]}'`;

  return {
    baseUrl,
    opencode,
    curl,
    powershell,
  };
}

interface CodeTabsProps {
  initialOrigin: string;
}

type TabId = 'opencode' | 'curl' | 'powershell';

export function CodeTabs({ initialOrigin }: CodeTabsProps) {
  const [origin, setOrigin] = useState(initialOrigin);
  const [activeTab, setActiveTab] = useState<TabId>('opencode');
  const [copiedKey, setCopiedKey] = useState<'baseUrl' | 'code' | null>(null);

  useEffect(() => {
    if (typeof window !== 'undefined' && window.location?.origin) {
      setOrigin(window.location.origin);
    }
  }, []);

  const snippets = buildDocSnippets(origin);

  const activeCode =
    activeTab === 'opencode'
      ? snippets.opencode
      : activeTab === 'curl'
        ? snippets.curl
        : snippets.powershell;

  const handleCopy = async (text: string, target: 'baseUrl' | 'code') => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(target);
      setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      // Clipboard blocked in non-HTTPS contexts
    }
  };

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 sm:p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-xs font-medium text-slate-500">Base URL Ray AI</p>
            <code className="mt-1 block font-mono text-sm font-medium text-slate-900 sm:text-base">
              {snippets.baseUrl}
            </code>
          </div>
          <button
            type="button"
            onClick={() => handleCopy(snippets.baseUrl, 'baseUrl')}
            className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-800 shadow-2xs transition-colors hover:bg-slate-100"
          >
            {copiedKey === 'baseUrl' ? (
              <>
                <Check className="h-4 w-4 text-emerald-600" />
                Tersalin
              </>
            ) : (
              <>
                <Copy className="h-4 w-4 text-slate-500" />
                Salin Base URL
              </>
            )}
          </button>
        </div>
      </div>

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xs">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50 px-3 py-2.5 sm:px-4">
          <div className="flex flex-wrap items-center gap-1.5" role="tablist" aria-label="Contoh integrasi">
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'opencode'}
              onClick={() => setActiveTab('opencode')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium transition-colors ${
                activeTab === 'opencode'
                  ? 'bg-white text-blue-700 shadow-2xs ring-1 ring-slate-200'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              <FileJson className="h-4 w-4" />
              opencode.json
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'curl'}
              onClick={() => setActiveTab('curl')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium transition-colors ${
                activeTab === 'curl'
                  ? 'bg-white text-blue-700 shadow-2xs ring-1 ring-slate-200'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              <Terminal className="h-4 w-4" />
              cURL
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'powershell'}
              onClick={() => setActiveTab('powershell')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium transition-colors ${
                activeTab === 'powershell'
                  ? 'bg-white text-blue-700 shadow-2xs ring-1 ring-slate-200'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              <Code2 className="h-4 w-4" />
              PowerShell
            </button>
          </div>

          <button
            type="button"
            onClick={() => handleCopy(activeCode, 'code')}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100"
          >
            {copiedKey === 'code' ? (
              <>
                <Check className="h-3.5 w-3.5 text-emerald-600" />
                Kode Tersalin
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5 text-slate-500" />
                Salin Kode
              </>
            )}
          </button>
        </div>

        <pre className="overflow-x-auto bg-white p-4 font-mono text-[13px] leading-6 text-slate-800 sm:p-5">
          <code>{activeCode}</code>
        </pre>
      </div>
    </div>
  );
}
