import { describe, it, expect } from 'vitest';
import { buildDocSnippets } from '@/components/CodeTabs';

describe('Ray AI buyer documentation snippets', () => {
  it('generates opencode.json, curl, and PowerShell snippets with ray- placeholder and no private branding', () => {
    const snippets = buildDocSnippets('https://ray-ai-gateway.vercel.app');
    expect(snippets.baseUrl).toBe('https://ray-ai-gateway.vercel.app/v1');
    expect(snippets.opencode).toContain('"baseURL": "https://ray-ai-gateway.vercel.app/v1"');
    expect(snippets.opencode).toContain('"name": "Ray AI"');
    expect(snippets.opencode).toContain('ray-YOUR_API_KEY');
    expect(snippets.curl).toContain('https://ray-ai-gateway.vercel.app/v1/chat/completions');
    expect(snippets.powershell).toContain('Invoke-RestMethod');
    expect(snippets.powershell).toContain('curl.exe');
    expect(snippets.python).toContain('OpenAI');
    expect(snippets.python).toContain('https://ray-ai-gateway.vercel.app/v1');
    expect(snippets.node).toContain('new OpenAI');
    expect(JSON.stringify(snippets).toLowerCase()).not.toContain('geraikita');
  });

  it('handles trailing slashes on origin cleanly', () => {
    const snippets = buildDocSnippets('https://ray-ai-gateway.vercel.app///');
    expect(snippets.baseUrl).toBe('https://ray-ai-gateway.vercel.app/v1');
  });
});
