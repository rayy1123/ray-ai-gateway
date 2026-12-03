import { describe, it, expect } from 'vitest';
import { buildDocSnippets } from '@/components/CodeTabs';
import { buildCustomerTutorialTargets } from '@/components/CustomerIntegrationTutorial';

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

  it('builds customer tutorial targets with explicit file locations and injected ray- key', () => {
    const targets = buildCustomerTutorialTargets(
      'https://ray-ai-gateway.vercel.app',
      'ray-demo-live-key',
      'gpt-6-2-sol'
    );
    expect(targets.map((t) => t.id)).toEqual([
      'opencode',
      'cursor_cline',
      'env',
      'python',
      'node',
      'curl',
    ]);
    for (const target of targets) {
      expect(target.whereToPut.length).toBeGreaterThan(0);
      expect(target.steps.length).toBeGreaterThan(0);
      expect(target.code).toContain('https://ray-ai-gateway.vercel.app/v1');
      expect(target.code).toContain('ray-demo-live-key');
      expect(target.code).toContain('gpt-6-2-sol');
      expect(JSON.stringify(target).toLowerCase()).not.toContain('geraikita');
    }
  });
});
