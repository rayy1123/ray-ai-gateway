export interface ModelCatalogItem {
  id: string;
  name: string;
  family: 'Claude' | 'GPT' | 'Gemini' | 'DeepSeek' | 'GLM' | 'Kimi' | 'Qwen' | 'MiniMax' | 'Mistral' | 'Other';
  context: string;
  capability: 'Supports images' | 'Text';
  tier: 'Standard' | 'Budget';
  baseInputUsdPer1M: number;
  baseOutputUsdPer1M: number;
  baseRequestUsd: number;
  note?: string;
}

export interface TopupPackagePreset {
  id: string;
  name: string;
  amountIdr: number;
  tagline: string;
}

export const DEFAULT_MARKUP_PERCENT = 100;
export const DEFAULT_USD_TO_IDR = 16500;

export const TOPUP_PACKAGES: TopupPackagePreset[] = [
  { id: 'starter', name: 'Starter 25.000 RP', amountIdr: 25000, tagline: 'Dapat 25.000 Ray-Point untuk coba API & chat ringan' },
  { id: 'pro', name: 'Developer 50.000 RP', amountIdr: 50000, tagline: 'Dapat 50.000 Ray-Point untuk coding harian di OpenCode' },
  { id: 'team', name: 'Builder 100.000 RP', amountIdr: 100000, tagline: 'Dapat 100.000 Ray-Point untuk sesi coding intensif' },
  { id: 'studio', name: 'Studio 250.000 RP', amountIdr: 250000, tagline: 'Dapat 250.000 Ray-Point untuk tim & proyek penuh' },
];

export function applyPriceMarkup(baseUsd: number, markupPercent = DEFAULT_MARKUP_PERCENT): number {
  if (!Number.isFinite(baseUsd) || baseUsd <= 0) return 0;
  return Number((baseUsd * (1 + markupPercent / 100)).toFixed(6));
}

export function formatUsd(usd: number): string {
  if (!Number.isFinite(usd) || usd <= 0) return 'FREE';
  if (usd >= 0.1 || Math.abs(usd * 100 - Math.round(usd * 100)) < 1e-6) {
    return `$${usd.toFixed(2)}`;
  }
  return `$${Number(usd.toFixed(5))}`;
}

export function formatIdr(amountIdr: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(Math.round(amountIdr));
}

export function formatIdrFromUsd(usd: number, usdToIdr = DEFAULT_USD_TO_IDR): string {
  if (!Number.isFinite(usd) || usd <= 0) return 'FREE';
  return formatIdr(usd * usdToIdr);
}

export function usdToRayPoints(usd: number, usdToIdr = DEFAULT_USD_TO_IDR): number {
  if (!Number.isFinite(usd) || usd <= 0) return 0;
  return Math.round(usd * usdToIdr);
}

export function formatRayPoints(rp: number): string {
  if (!Number.isFinite(rp) || rp <= 0) return 'FREE';
  return `${new Intl.NumberFormat('id-ID').format(Math.round(rp))} RP`;
}

export function parseContextTokens(context: string): number {
  const clean = context.trim().toUpperCase();
  if (!clean || clean === '—' || clean === '-') return 0;
  if (clean.endsWith('M')) {
    const n = Number(clean.slice(0, -1));
    return Number.isFinite(n) ? Math.round(n * 1_000_000) : 0;
  }
  if (clean.endsWith('K')) {
    const n = Number(clean.slice(0, -1));
    return Number.isFinite(n) ? Math.round(n * 1_000) : 0;
  }
  const direct = Number(clean);
  return Number.isFinite(direct) ? Math.round(direct) : 0;
}

export function estimateRequestCostUsd(
  model: ModelCatalogItem,
  inputTokens: number,
  outputTokens: number,
  markupPercent = DEFAULT_MARKUP_PERCENT
): number {
  const safeIn = Math.max(0, Number(inputTokens) || 0);
  const safeOut = Math.max(0, Number(outputTokens) || 0);
  const inUsd = (safeIn / 1_000_000) * applyPriceMarkup(model.baseInputUsdPer1M, markupPercent);
  const outUsd = (safeOut / 1_000_000) * applyPriceMarkup(model.baseOutputUsdPer1M, markupPercent);
  const reqUsd = applyPriceMarkup(model.baseRequestUsd, markupPercent);
  return Number((reqUsd + inUsd + outUsd).toFixed(6));
}

const POPULAR_MODEL_IDS = [
  'claude-opus-5-5',
  'claude-sonnet-5-5',
  'gpt-6-2-sol',
  'gemini-4-hydrogen',
  'deepseek-v4.1-flash',
  'qwen3-coder-480b-a35b',
  'kimi-k3',
  'glm-5.4',
];

export function getPopularModels(): ModelCatalogItem[] {
  return POPULAR_MODEL_IDS.map((id) => MODEL_CATALOG.find((m) => m.id === id)).filter(
    (m): m is ModelCatalogItem => Boolean(m)
  );
}

export function getModelById(id: string): ModelCatalogItem | undefined {
  return MODEL_CATALOG.find((m) => m.id === id);
}

export function getSimilarModels(model: ModelCatalogItem, limit = 4): ModelCatalogItem[] {
  const sameFamily = MODEL_CATALOG.filter((m) => m.id !== model.id && m.family === model.family);
  const others = MODEL_CATALOG.filter((m) => m.id !== model.id && m.family !== model.family);
  return [...sameFamily, ...others].slice(0, limit);
}

export const MODEL_CATALOG: ModelCatalogItem[] = [
  // Claude
  { id: 'claude-opus-5-5', name: 'Claude Opus 5.5', family: 'Claude', context: '1M', capability: 'Supports images', tier: 'Standard', baseInputUsdPer1M: 0.42, baseOutputUsdPer1M: 1.68, baseRequestUsd: 0.0054 },
  { id: 'claude-opus-5-5-uncensored', name: 'Claude Opus 5.5 Uncensored', family: 'Claude', context: '1M', capability: 'Supports images', tier: 'Standard', baseInputUsdPer1M: 3.85, baseOutputUsdPer1M: 19.27, baseRequestUsd: 0.0060 },
  { id: 'claude-sonnet-5-5', name: 'Claude Sonnet 5.5', family: 'Claude', context: '1M', capability: 'Supports images', tier: 'Standard', baseInputUsdPer1M: 0.12, baseOutputUsdPer1M: 0.63, baseRequestUsd: 0.0027 },
  { id: 'claude-haiku-5-5', name: 'Claude Haiku 5.5', family: 'Claude', context: '1M', capability: 'Supports images', tier: 'Standard', baseInputUsdPer1M: 0.04, baseOutputUsdPer1M: 0.22, baseRequestUsd: 0.0015 },
  { id: 'claude-fable-5-2', name: 'Claude Fable 5.2', family: 'Claude', context: '1M', capability: 'Supports images', tier: 'Standard', baseInputUsdPer1M: 0.42, baseOutputUsdPer1M: 2.11, baseRequestUsd: 0.0065 },
  { id: 'claude-fable-5-1', name: 'Claude Fable 5.1', family: 'Claude', context: '1M', capability: 'Supports images', tier: 'Standard', baseInputUsdPer1M: 0.42, baseOutputUsdPer1M: 2.11, baseRequestUsd: 0.0065 },
  { id: 'claude-fable-5', name: 'Claude Fable 5', family: 'Claude', context: '1M', capability: 'Supports images', tier: 'Standard', baseInputUsdPer1M: 0.42, baseOutputUsdPer1M: 2.10, baseRequestUsd: 0.0081 },
  { id: 'claude-opus-5', name: 'Claude Opus 5', family: 'Claude', context: '1M', capability: 'Supports images', tier: 'Standard', baseInputUsdPer1M: 0.21, baseOutputUsdPer1M: 1.05, baseRequestUsd: 0.0060 },
  { id: 'claude-opus-5-thinking', name: 'Claude Opus 5 Thinking', family: 'Claude', context: '1M', capability: 'Supports images', tier: 'Standard', baseInputUsdPer1M: 0.21, baseOutputUsdPer1M: 1.05, baseRequestUsd: 0.0054 },
  { id: 'claude-sonnet-5', name: 'Claude Sonnet 5', family: 'Claude', context: '1M', capability: 'Supports images', tier: 'Standard', baseInputUsdPer1M: 0.12, baseOutputUsdPer1M: 0.63, baseRequestUsd: 0.0027 },
  { id: 'claude-sonnet-5-uncensored', name: 'Claude Sonnet 5 Uncensored', family: 'Claude', context: '700K', capability: 'Supports images', tier: 'Standard', baseInputUsdPer1M: 0, baseOutputUsdPer1M: 0, baseRequestUsd: 0.0016 },
  { id: 'claude-sonnet-5-thinking', name: 'Claude Sonnet 5 Thinking', family: 'Claude', context: '1M', capability: 'Supports images', tier: 'Standard', baseInputUsdPer1M: 0.12, baseOutputUsdPer1M: 0.63, baseRequestUsd: 0.0054 },
  { id: 'claude-opus-4-8', name: 'Claude Opus 4.8', family: 'Claude', context: '1M', capability: 'Supports images', tier: 'Standard', baseInputUsdPer1M: 0.21, baseOutputUsdPer1M: 1.05, baseRequestUsd: 0.0049 },
  { id: 'claude-opus-4-7', name: 'Claude Opus 4.7', family: 'Claude', context: '1M', capability: 'Supports images', tier: 'Standard', baseInputUsdPer1M: 0.21, baseOutputUsdPer1M: 1.05, baseRequestUsd: 0.0038 },
  { id: 'claude-opus-4-6', name: 'Claude Opus 4.6', family: 'Claude', context: '1M', capability: 'Supports images', tier: 'Standard', baseInputUsdPer1M: 0.21, baseOutputUsdPer1M: 1.05, baseRequestUsd: 0.0027 },
  { id: 'claude-opus-4-6-uncensored', name: 'Claude Opus 4.6 Uncensored', family: 'Claude', context: '1M', capability: 'Supports images', tier: 'Standard', baseInputUsdPer1M: 0, baseOutputUsdPer1M: 0, baseRequestUsd: 0.0014 },
  { id: 'claude-sonnet-4-6', name: 'Claude Sonnet 4.6', family: 'Claude', context: '1M', capability: 'Supports images', tier: 'Standard', baseInputUsdPer1M: 0.12, baseOutputUsdPer1M: 0.63, baseRequestUsd: 0.0022 },

  // GPT
  { id: 'gpt-6-2-sol', name: 'GPT 6.2 Sol', family: 'GPT', context: '1M', capability: 'Supports images', tier: 'Standard', baseInputUsdPer1M: 0.84, baseOutputUsdPer1M: 1.68, baseRequestUsd: 0.0038 },
  { id: 'gpt-6-1-sol', name: 'GPT 6.1 Sol', family: 'GPT', context: '1M', capability: 'Supports images', tier: 'Standard', baseInputUsdPer1M: 0.84, baseOutputUsdPer1M: 1.68, baseRequestUsd: 0.0038 },
  { id: 'gpt-6-1-terra', name: 'GPT 6.1 Terra', family: 'GPT', context: '1M', capability: 'Supports images', tier: 'Standard', baseInputUsdPer1M: 0.84, baseOutputUsdPer1M: 1.68, baseRequestUsd: 0.0033 },
  { id: 'gpt-6-astra', name: 'GPT 6 Astra', family: 'GPT', context: '1M', capability: 'Supports images', tier: 'Standard', baseInputUsdPer1M: 0.14, baseOutputUsdPer1M: 0.27, baseRequestUsd: 0.0071 },
  { id: 'gpt-6-sol', name: 'GPT 6 Sol', family: 'GPT', context: '1M', capability: 'Supports images', tier: 'Standard', baseInputUsdPer1M: 0.07, baseOutputUsdPer1M: 0.09, baseRequestUsd: 0.0035 },
  { id: 'gpt-6-luna', name: 'GPT 6 Luna', family: 'GPT', context: '1M', capability: 'Supports images', tier: 'Standard', baseInputUsdPer1M: 0.03, baseOutputUsdPer1M: 0.07, baseRequestUsd: 0.0016 },
  { id: 'gpt-5.6-sol', name: 'GPT 5.6 Sol', family: 'GPT', context: '512K', capability: 'Supports images', tier: 'Standard', baseInputUsdPer1M: 0.17, baseOutputUsdPer1M: 1.34, baseRequestUsd: 0.0043 },
  { id: 'gpt-5.6-terra', name: 'GPT 5.6 Terra', family: 'GPT', context: '512K', capability: 'Supports images', tier: 'Standard', baseInputUsdPer1M: 0.17, baseOutputUsdPer1M: 1.34, baseRequestUsd: 0.0024 },
  { id: 'gpt-5.6-luna', name: 'GPT 5.6 Luna', family: 'GPT', context: '512K', capability: 'Supports images', tier: 'Standard', baseInputUsdPer1M: 0.12, baseOutputUsdPer1M: 1.01, baseRequestUsd: 0.0027 },
  { id: 'gpt-oss-120b', name: 'GPT-OSS 120B', family: 'GPT', context: '128K', capability: 'Text', tier: 'Budget', baseInputUsdPer1M: 0.14, baseOutputUsdPer1M: 0.58, baseRequestUsd: 0.00054 },
  { id: 'gpt-oss-20b', name: 'GPT-OSS 20B', family: 'GPT', context: '128K', capability: 'Text', tier: 'Budget', baseInputUsdPer1M: 0.07, baseOutputUsdPer1M: 0.29, baseRequestUsd: 0.00054 },

  // Gemini
  { id: 'gemini-4-argon', name: 'Gemini 4 Argon', family: 'Gemini', context: '1M', capability: 'Supports images', tier: 'Standard', baseInputUsdPer1M: 1.93, baseOutputUsdPer1M: 9.64, baseRequestUsd: 0.0046 },
  { id: 'gemini-4-hydrogen', name: 'Gemini 4 Hydrogen', family: 'Gemini', context: '1M', capability: 'Supports images', tier: 'Standard', baseInputUsdPer1M: 0, baseOutputUsdPer1M: 0, baseRequestUsd: 0.0054 },
  { id: 'gemini-3.8-flash-video', name: 'Gemini 3.8 Flash (Video)', family: 'Gemini', context: '1M', capability: 'Supports images', tier: 'Standard', baseInputUsdPer1M: 0.03, baseOutputUsdPer1M: 0.03, baseRequestUsd: 0.0041, note: 'Mendukung video hingga ±20 menit per request' },

  // DeepSeek
  { id: 'deepseek-v4.1-flash', name: 'DeepSeek V4.1 Flash', family: 'DeepSeek', context: '512K', capability: 'Supports images', tier: 'Standard', baseInputUsdPer1M: 0.01, baseOutputUsdPer1M: 0.03, baseRequestUsd: 0.0011 },
  { id: 'deepseek-v4.1-flash-uncensored', name: 'DeepSeek V4.1 Flash Uncensored', family: 'DeepSeek', context: '850K', capability: 'Text', tier: 'Standard', baseInputUsdPer1M: 1.93, baseOutputUsdPer1M: 11.56, baseRequestUsd: 0.0018 },
  { id: 'deepseek-v4-1-flash-1017', name: 'DeepSeek V4.1 Flash 1017', family: 'DeepSeek', context: '1M', capability: 'Supports images', tier: 'Standard', baseInputUsdPer1M: 1.16, baseOutputUsdPer1M: 3.82, baseRequestUsd: 0.0014 },
  { id: 'deepseek-v4.1-flash-1017-uncensored', name: 'DeepSeek V4.1 Flash 1017 Uncensored', family: 'DeepSeek', context: '1M', capability: 'Text', tier: 'Standard', baseInputUsdPer1M: 0.27, baseOutputUsdPer1M: 0.40, baseRequestUsd: 0.0012 },
  { id: 'deepseek-v4-pro', name: 'DeepSeek V4 Pro', family: 'DeepSeek', context: '512K', capability: 'Text', tier: 'Standard', baseInputUsdPer1M: 0.02, baseOutputUsdPer1M: 0.04, baseRequestUsd: 0.0014 },
  { id: 'deepseek-v4-flash', name: 'DeepSeek V4 Flash', family: 'DeepSeek', context: '512K', capability: 'Text', tier: 'Standard', baseInputUsdPer1M: 0.0054, baseOutputUsdPer1M: 0.03, baseRequestUsd: 0.0011 },
  { id: 'deepseek-v4-flash-0731-uncensored', name: 'DeepSeek V4 Flash 0731 Uncensored', family: 'DeepSeek', context: '850K', capability: 'Text', tier: 'Standard', baseInputUsdPer1M: 0.27, baseOutputUsdPer1M: 0.40, baseRequestUsd: 0.00071 },
  { id: 'deepseek-ai-v3.2', name: 'DeepSeek V3.2', family: 'DeepSeek', context: '128K', capability: 'Text', tier: 'Budget', baseInputUsdPer1M: 0.60, baseOutputUsdPer1M: 1.78, baseRequestUsd: 0.00054 },
  { id: 'deepseek-ai-v3.1', name: 'DeepSeek V3.1', family: 'DeepSeek', context: '128K', capability: 'Text', tier: 'Budget', baseInputUsdPer1M: 0.56, baseOutputUsdPer1M: 1.62, baseRequestUsd: 0.00054 },

  // GLM
  { id: 'glm-5.4', name: 'GLM 5.4', family: 'GLM', context: '1M', capability: 'Supports images', tier: 'Standard', baseInputUsdPer1M: 0.96, baseOutputUsdPer1M: 3.08, baseRequestUsd: 0.0033 },
  { id: 'glm-5.3', name: 'GLM 5.3', family: 'GLM', context: '1M', capability: 'Text', tier: 'Standard', baseInputUsdPer1M: 0.05, baseOutputUsdPer1M: 0.12, baseRequestUsd: 0.0027 },
  { id: 'glm-5-3-flash', name: 'GLM 5.3 Flash', family: 'GLM', context: '1M', capability: 'Supports images', tier: 'Standard', baseInputUsdPer1M: 1.35, baseOutputUsdPer1M: 0.25, baseRequestUsd: 0.0027 },
  { id: 'glm-5.2', name: 'GLM 5.2', family: 'GLM', context: '1M', capability: 'Text', tier: 'Standard', baseInputUsdPer1M: 0.05, baseOutputUsdPer1M: 0.12, baseRequestUsd: 0.0019 },
  { id: 'zai-glm-5', name: 'GLM-5', family: 'GLM', context: '200K', capability: 'Text', tier: 'Budget', baseInputUsdPer1M: 0.96, baseOutputUsdPer1M: 3.08, baseRequestUsd: 0.00054 },
  { id: 'zai-glm-4.7', name: 'GLM-4.7', family: 'GLM', context: '200K', capability: 'Text', tier: 'Budget', baseInputUsdPer1M: 0.58, baseOutputUsdPer1M: 2.12, baseRequestUsd: 0.00054 },
  { id: 'zai-glm-4.7-flash', name: 'GLM-4.7 Flash', family: 'GLM', context: '200K', capability: 'Text', tier: 'Budget', baseInputUsdPer1M: 0.07, baseOutputUsdPer1M: 0.39, baseRequestUsd: 0.00054 },

  // Kimi
  { id: 'kimi-k3.1-pro-uncensored', name: 'Kimi K3.1 Pro Uncensored', family: 'Kimi', context: '1M', capability: 'Supports images', tier: 'Standard', baseInputUsdPer1M: 0.58, baseOutputUsdPer1M: 2.41, baseRequestUsd: 0.0043 },
  { id: 'kimi-k3', name: 'Kimi K3', family: 'Kimi', context: '256K', capability: 'Text', tier: 'Standard', baseInputUsdPer1M: 0.15, baseOutputUsdPer1M: 0.34, baseRequestUsd: 0.0023 },
  { id: 'kimi-k3-uncensored', name: 'Kimi K3 Uncensored', family: 'Kimi', context: '900K', capability: 'Supports images', tier: 'Standard', baseInputUsdPer1M: 0.58, baseOutputUsdPer1M: 2.41, baseRequestUsd: 0.0011 },
  { id: 'kimi-k2.5', name: 'Kimi K2.5', family: 'Kimi', context: '256K', capability: 'Text', tier: 'Budget', baseInputUsdPer1M: 0.58, baseOutputUsdPer1M: 2.89, baseRequestUsd: 0.00054 },
  { id: 'kimi-k2-thinking', name: 'Kimi K2 Thinking', family: 'Kimi', context: '256K', capability: 'Text', tier: 'Budget', baseInputUsdPer1M: 0.58, baseOutputUsdPer1M: 2.41, baseRequestUsd: 0.00054 },

  // Qwen
  { id: 'qwen3-235b-a22b-2507', name: 'Qwen3 235B A22B 2507', family: 'Qwen', context: '256K', capability: 'Text', tier: 'Budget', baseInputUsdPer1M: 0.21, baseOutputUsdPer1M: 0.85, baseRequestUsd: 0.00054 },
  { id: 'qwen-3-8-max', name: 'Qwen 3.8 Max', family: 'Qwen', context: '1M', capability: 'Supports images', tier: 'Standard', baseInputUsdPer1M: 1.93, baseOutputUsdPer1M: 5.78, baseRequestUsd: 0.0022 },
  { id: 'qwen-3-8-flash', name: 'Qwen 3.8 Flash', family: 'Qwen', context: '1M', capability: 'Supports images', tier: 'Standard', baseInputUsdPer1M: 0.14, baseOutputUsdPer1M: 0.45, baseRequestUsd: 0.0011 },
  { id: 'qwen-3-8-flash-uncensored', name: 'Qwen 3.8 Flash Uncensored', family: 'Qwen', context: '900K', capability: 'Supports images', tier: 'Standard', baseInputUsdPer1M: 0.14, baseOutputUsdPer1M: 0.45, baseRequestUsd: 0.00071 },
  { id: 'qwen-max', name: 'Qwen3 Max', family: 'Qwen', context: '1M', capability: 'Text', tier: 'Standard', baseInputUsdPer1M: 0.25, baseOutputUsdPer1M: 0.75, baseRequestUsd: 0.0014 },
  { id: 'qwen3-32b', name: 'Qwen3 32B', family: 'Qwen', context: '—', capability: 'Text', tier: 'Budget', baseInputUsdPer1M: 0.14, baseOutputUsdPer1M: 0.58, baseRequestUsd: 0.00054 },
  { id: 'qwen3-next-80b-a3b', name: 'Qwen3 Next 80B A3B', family: 'Qwen', context: '256K', capability: 'Text', tier: 'Budget', baseInputUsdPer1M: 0.13, baseOutputUsdPer1M: 1.16, baseRequestUsd: 0.00054 },
  { id: 'qwen3-vl-235b-a22b', name: 'Qwen3 VL 235B A22B', family: 'Qwen', context: '256K', capability: 'Supports images', tier: 'Budget', baseInputUsdPer1M: 0.51, baseOutputUsdPer1M: 2.56, baseRequestUsd: 0.00054 },
  { id: 'qwen3-coder-30b-a3b', name: 'Qwen3 Coder 30B A3B', family: 'Qwen', context: '256K', capability: 'Text', tier: 'Budget', baseInputUsdPer1M: 0.14, baseOutputUsdPer1M: 0.58, baseRequestUsd: 0.00054 },
  { id: 'qwen3-coder-480b-a35b', name: 'Qwen3 Coder 480B A35B', family: 'Qwen', context: '256K', capability: 'Text', tier: 'Budget', baseInputUsdPer1M: 0.43, baseOutputUsdPer1M: 1.73, baseRequestUsd: 0.00054 },
  { id: 'qwen3-coder-next', name: 'Qwen3 Coder Next', family: 'Qwen', context: '256K', capability: 'Text', tier: 'Budget', baseInputUsdPer1M: 0.48, baseOutputUsdPer1M: 1.16, baseRequestUsd: 0.00054 },

  // MiniMax
  { id: 'minimax-m3-uncensored', name: 'MiniMax M3 Uncensored', family: 'MiniMax', context: '950K', capability: 'Supports images', tier: 'Standard', baseInputUsdPer1M: 0, baseOutputUsdPer1M: 0, baseRequestUsd: 0.0015 },
  { id: 'minimaxai-m2.5', name: 'MiniMax M2.5', family: 'MiniMax', context: '200K', capability: 'Text', tier: 'Budget', baseInputUsdPer1M: 0.29, baseOutputUsdPer1M: 1.16, baseRequestUsd: 0.00054 },
  { id: 'minimaxai-m2.1', name: 'MiniMax M2.1', family: 'MiniMax', context: '200K', capability: 'Text', tier: 'Budget', baseInputUsdPer1M: 0.29, baseOutputUsdPer1M: 1.16, baseRequestUsd: 0.00054 },
  { id: 'minimaxai-m2', name: 'MiniMax M2', family: 'MiniMax', context: '200K', capability: 'Text', tier: 'Budget', baseInputUsdPer1M: 0.29, baseOutputUsdPer1M: 1.16, baseRequestUsd: 0.00054 },

  // Mistral
  { id: 'magistral-small-2509', name: 'Magistral Small 2509', family: 'Mistral', context: '128K', capability: 'Supports images', tier: 'Budget', baseInputUsdPer1M: 0.48, baseOutputUsdPer1M: 1.45, baseRequestUsd: 0.00027 },
  { id: 'ministral-3-14b', name: 'Ministral 3 14B', family: 'Mistral', context: '128K', capability: 'Supports images', tier: 'Budget', baseInputUsdPer1M: 0.19, baseOutputUsdPer1M: 0.19, baseRequestUsd: 0.00027 },
  { id: 'ministral-3-3b', name: 'Ministral 3 3B', family: 'Mistral', context: '128K', capability: 'Supports images', tier: 'Budget', baseInputUsdPer1M: 0.10, baseOutputUsdPer1M: 0.10, baseRequestUsd: 0.00027 },
  { id: 'ministral-3-8b', name: 'Ministral 3 8B', family: 'Mistral', context: '128K', capability: 'Supports images', tier: 'Budget', baseInputUsdPer1M: 0.14, baseOutputUsdPer1M: 0.14, baseRequestUsd: 0.00027 },
  { id: 'mistral-large-3', name: 'Mistral Large 3', family: 'Mistral', context: '256K', capability: 'Text', tier: 'Budget', baseInputUsdPer1M: 0.48, baseOutputUsdPer1M: 1.45, baseRequestUsd: 0.00054 },
  { id: 'devstral-2-123b', name: 'Devstral 2 123B', family: 'Mistral', context: '256K', capability: 'Text', tier: 'Budget', baseInputUsdPer1M: 0.39, baseOutputUsdPer1M: 1.93, baseRequestUsd: 0.00054 },

  // Other (Gemma, Nemotron, Palmyra)
  { id: 'gemma-3-12b', name: 'Gemma 3 12B', family: 'Other', context: '128K', capability: 'Text', tier: 'Budget', baseInputUsdPer1M: 0.09, baseOutputUsdPer1M: 0.28, baseRequestUsd: 0.00054 },
  { id: 'gemma-3-27b', name: 'Gemma 3 27B', family: 'Other', context: '128K', capability: 'Text', tier: 'Budget', baseInputUsdPer1M: 0.22, baseOutputUsdPer1M: 0.37, baseRequestUsd: 0.00054 },
  { id: 'gemma-3-4b', name: 'Gemma 3 4B', family: 'Other', context: '128K', capability: 'Supports images', tier: 'Budget', baseInputUsdPer1M: 0.04, baseOutputUsdPer1M: 0.08, baseRequestUsd: 0.00027 },
  { id: 'nemotron-nano-3-30b', name: 'Nemotron 3 Nano 30B', family: 'Other', context: '—', capability: 'Text', tier: 'Budget', baseInputUsdPer1M: 0.06, baseOutputUsdPer1M: 0.23, baseRequestUsd: 0.00027 },
  { id: 'nemotron-3-super-120b', name: 'Nemotron 3 Super 120B', family: 'Other', context: '—', capability: 'Text', tier: 'Budget', baseInputUsdPer1M: 0.14, baseOutputUsdPer1M: 0.63, baseRequestUsd: 0.00054 },
  { id: 'palmyra-vision-7b', name: 'Palmyra Vision 7B', family: 'Other', context: '—', capability: 'Supports images', tier: 'Budget', baseInputUsdPer1M: 0.14, baseOutputUsdPer1M: 0.58, baseRequestUsd: 0.00027 },
];
