import { NextResponse } from 'next/server';
import { getSupabaseAdmin } from '@/lib/supabase';

interface StatusLogRow {
  model: string | null;
  status_code: number;
  latency_ms: number;
  total_tokens: number;
  created_at: string;
}

const WINDOW_HOURS: Record<string, number> = {
  '60m': 1,
  '24h': 24,
  '7d': 24 * 7,
  '30d': 24 * 30,
};

export async function GET(request: Request): Promise<Response> {
  const url = new URL(request.url);
  const windowParam = url.searchParams.get('window') ?? '24h';
  const hours = WINDOW_HOURS[windowParam] ?? 24;
  const windowKey = WINDOW_HOURS[windowParam] ? windowParam : '24h';
  const sinceIso = new Date(Date.now() - hours * 60 * 60 * 1000).toISOString();

  try {
    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from('usage_logs')
      .select('model, status_code, latency_ms, total_tokens, created_at')
      .gte('created_at', sinceIso)
      .order('created_at', { ascending: false })
      .limit(2000);

    if (error) {
      return NextResponse.json({ error: 'Gagal memuat status layanan.' }, { status: 500 });
    }

    const rows = (data ?? []) as StatusLogRow[];
    const totalRequests = rows.length;
    const okCount = rows.filter((r) => r.status_code >= 200 && r.status_code < 400).length;
    const totalTokens = rows.reduce((s, r) => s + (Number(r.total_tokens) || 0), 0);
    const totalLatency = rows.reduce((s, r) => s + (Number(r.latency_ms) || 0), 0);

    const byModel = new Map<
      string,
      { requests: number; ok: number; latencySum: number; totalTokens: number }
    >();

    for (const row of rows) {
      const modelName = row.model?.trim() || 'other';
      const entry = byModel.get(modelName) ?? {
        requests: 0,
        ok: 0,
        latencySum: 0,
        totalTokens: 0,
      };
      entry.requests += 1;
      if (row.status_code >= 200 && row.status_code < 400) {
        entry.ok += 1;
      }
      entry.latencySum += Number(row.latency_ms) || 0;
      entry.totalTokens += Number(row.total_tokens) || 0;
      byModel.set(modelName, entry);
    }

    const models = Array.from(byModel.entries())
      .map(([model, stats]) => {
        const successRate = Number(((stats.ok / stats.requests) * 100).toFixed(1));
        return {
          model,
          requests: stats.requests,
          successRate,
          avgLatencyMs: Math.round(stats.latencySum / stats.requests),
          totalTokens: stats.totalTokens,
          status: successRate >= 80 ? 'operational' : 'degraded',
        };
      })
      .sort((a, b) => b.requests - a.requests);

    return NextResponse.json({
      summary: {
        window: windowKey,
        totalRequests,
        successRate: totalRequests > 0 ? Number(((okCount / totalRequests) * 100).toFixed(1)) : 100,
        avgLatencyMs: totalRequests > 0 ? Math.round(totalLatency / totalRequests) : 0,
        totalTokens,
      },
      models,
    });
  } catch {
    return NextResponse.json({ error: 'Terjadi kesalahan server.' }, { status: 500 });
  }
}
