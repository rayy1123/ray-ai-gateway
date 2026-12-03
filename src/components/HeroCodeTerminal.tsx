'use client';

import { useMemo, useState } from 'react';
import { Check, Copy } from 'lucide-react';

interface HeroCodeTerminalProps {
  initialOrigin: string;
}

type HeroTab = 'curl' | 'python' | 'node' | 'opencode';

export function HeroCodeTerminal({ initialOrigin }: HeroCodeTerminalProps) {
  const [tab, setTab] = useState<HeroTab>('curl');
  const [copied, setCopied] = useState(false);

  const cleanOrigin = initialOrigin.replace(/\/+$/, '');
  const baseUrl = `${cleanOrigin}/v1`;

  const codeMap = useMemo<Record<HeroTab, string>>(
    () => ({
      curl: `# kompatibel penuh dengan SDK OpenAI
curl ${baseUrl}/chat/completions \\
  -H "Authorization: Bearer ray-xxxxxxxx" \\
  -H "Content-Type: application/json" \\
  -d '{
    "model": "claude-sonnet-5-5",
    "messages": [{"role": "user", "content": "Halo!"}]
  }'`,
      python: `from openai import OpenAI

client = OpenAI(
    base_url="${baseUrl}",
    api_key="ray-xxxxxxxx",
)

res = client.chat.completions.create(
    model="claude-sonnet-5-5",
    messages=[{"role": "user", "content": "Halo!"}],
    stream=True,
)`,
      node: `import OpenAI from "openai";

const client = new OpenAI({
  baseURL: "${baseUrl}",
  apiKey: "ray-xxxxxxxx",
});

const stream = await client.chat.completions.create({
  model: "claude-sonnet-5-5",
  messages: [{ role: "user", content: "Halo!" }],
  stream: true,
});`,
      opencode: `// Simpan di ./opencode.json
{
  "$schema": "https://opencode.ai/config.json",
  "provider": {
    "ray-ai": {
      "npm": "@ai-sdk/openai-compatible",
      "name": "Ray AI",
      "options": {
        "baseURL": "${baseUrl}",
        "apiKey": "ray-xxxxxxxx"
      }
    }
  }
}`,
    }),
    [baseUrl]
  );

  const activeCode = codeMap[tab];

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(activeCode);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      // Ignore clipboard failure
    }
  };

  return (
    <div className="overflow-hidden rounded-2xl border border-slate-800 bg-slate-950 text-slate-100 shadow-lg">
      <div className="flex items-center justify-between gap-2 border-b border-slate-800/90 bg-slate-900/90 px-3 py-2.5 sm:px-4">
        <div className="flex flex-nowrap items-center gap-1 overflow-x-auto">
          {(
            [
              ['curl', 'cURL'],
              ['python', 'Python'],
              ['node', 'Node.js'],
              ['opencode', 'opencode.json'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`shrink-0 rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                tab === id
                  ? 'bg-slate-800 text-white'
                  : 'text-slate-400 hover:bg-slate-800/60 hover:text-slate-200'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex shrink-0 items-center gap-1 rounded-md border border-slate-700 bg-slate-800/80 px-2.5 py-1 text-xs font-medium text-slate-200 transition-colors hover:bg-slate-700"
        >
          {copied ? (
            <>
              <Check className="h-3.5 w-3.5 text-emerald-400" />
              Tersalin
            </>
          ) : (
            <>
              <Copy className="h-3.5 w-3.5 text-slate-400" />
              Salin
            </>
          )}
        </button>
      </div>

      <pre className="overflow-x-auto p-4 font-mono text-xs leading-6 text-slate-200 sm:p-5 sm:text-[13px]">
        <code>{activeCode}</code>
      </pre>
    </div>
  );
}
