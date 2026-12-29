export type AiProvider = 'openai' | 'gemini' | 'anthropic';
export type AiProviderPreference = 'auto' | AiProvider;
export type AiTone = 'casual' | 'direct' | 'founder';

export interface AiRuntimeConfig {
  provider: AiProvider | null;
  apiKey: string | null;
  model: string | null;
}

export interface AiCompletionRequest {
  system: string;
  prompt: string;
  temperature?: number;
  maxTokens?: number;
  jsonMode?: boolean;
}

export interface AiCompletionResult {
  text: string;
  provider: AiProvider;
  model: string;
}

const DEFAULT_MODELS: Record<AiProvider, string> = {
  openai: process.env.OPENAI_MODEL || 'gpt-4o-mini',
  gemini: process.env.GEMINI_MODEL || 'gemini-2.0-flash',
  anthropic: process.env.ANTHROPIC_MODEL || 'claude-3-5-haiku-latest',
};

/**
 * Resolves the active AI provider from optional user BYOK key + environment variables.
 * Never throws when no key is configured — callers fall back to deterministic heuristics.
 */
export function resolveAiConfig(options?: {
  preferredProvider?: AiProviderPreference;
  userApiKey?: string | null;
}): AiRuntimeConfig {
  const pref = options?.preferredProvider ?? 'auto';
  const userKey = options?.userApiKey?.trim() || null;

  const detectFromKey = (key: string): AiProvider | null => {
    if (key.startsWith('sk-ant-')) return 'anthropic';
    if (key.startsWith('sk-')) return 'openai';
    if (key.startsWith('AIza')) return 'gemini';
    return null;
  };

  if (userKey) {
    const provider: AiProvider =
      pref !== 'auto' ? pref : detectFromKey(userKey) ?? 'openai';
    return { provider, apiKey: userKey, model: DEFAULT_MODELS[provider] };
  }

  const envMap: Record<AiProvider, string | null> = {
    openai: process.env.OPENAI_API_KEY?.trim() || null,
    gemini: process.env.GEMINI_API_KEY?.trim() || null,
    anthropic: process.env.ANTHROPIC_API_KEY?.trim() || null,
  };

  if (pref !== 'auto' && envMap[pref]) {
    return { provider: pref, apiKey: envMap[pref], model: DEFAULT_MODELS[pref] };
  }

  for (const p of ['openai', 'gemini', 'anthropic'] as const) {
    if (envMap[p]) {
      return { provider: p, apiKey: envMap[p], model: DEFAULT_MODELS[p] };
    }
  }

  return { provider: null, apiKey: null, model: null };
}

/**
 * Extracts and parses a JSON object or array from an LLM response string,
 * safely stripping markdown code fences if present.
 */
export function parseJsonFromAi<T>(raw: string): T | null {
  if (!raw?.trim()) return null;
  const cleaned = raw
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();

  try {
    return JSON.parse(cleaned) as T;
  } catch {
    const objMatch = cleaned.match(/\{[\s\S]*\}/);
    if (objMatch) {
      try {
        return JSON.parse(objMatch[0]) as T;
      } catch {
        return null;
      }
    }
    const arrMatch = cleaned.match(/\[[\s\S]*\]/);
    if (arrMatch) {
      try {
        return JSON.parse(arrMatch[0]) as T;
      } catch {
        return null;
      }
    }
    return null;
  }
}

/**
 * Zero-dependency LLM caller supporting OpenAI, Gemini, and Anthropic over HTTPS.
 * Returns null if no provider is configured or if the upstream request fails.
 */
export async function callAi(
  request: AiCompletionRequest,
  config: AiRuntimeConfig
): Promise<AiCompletionResult | null> {
  if (!config.provider || !config.apiKey || !config.model) {
    return null;
  }

  const maxTokens = request.maxTokens ?? 600;
  const temperature = request.temperature ?? 0.4;

  try {
    if (config.provider === 'openai') {
      const res = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${config.apiKey}`,
        },
        body: JSON.stringify({
          model: config.model,
          temperature,
          max_tokens: maxTokens,
          ...(request.jsonMode ? { response_format: { type: 'json_object' } } : {}),
          messages: [
            { role: 'system', content: request.system },
            { role: 'user', content: request.prompt },
          ],
        }),
        signal: AbortSignal.timeout(15000),
      });
      if (!res.ok) return null;
      const data = await res.json();
      const text = data?.choices?.[0]?.message?.content;
      if (typeof text !== 'string' || !text.trim()) return null;
      return { text: text.trim(), provider: config.provider, model: config.model };
    }

    if (config.provider === 'gemini') {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(config.model)}:generateContent?key=${encodeURIComponent(config.apiKey)}`;
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: request.system }] },
          contents: [{ role: 'user', parts: [{ text: request.prompt }] }],
          generationConfig: {
            temperature,
            maxOutputTokens: maxTokens,
            ...(request.jsonMode ? { responseMimeType: 'application/json' } : {}),
          },
        }),
        signal: AbortSignal.timeout(15000),
      });
      if (!res.ok) return null;
      const data = await res.json();
      const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
      if (typeof text !== 'string' || !text.trim()) return null;
      return { text: text.trim(), provider: config.provider, model: config.model };
    }

    if (config.provider === 'anthropic') {
      const res = await fetch('https://api.anthropic.com/v1/messages', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-api-key': config.apiKey,
          'anthropic-version': '2023-06-01',
        },
        body: JSON.stringify({
          model: config.model,
          max_tokens: maxTokens,
          temperature,
          system: request.system,
          messages: [{ role: 'user', content: request.prompt }],
        }),
        signal: AbortSignal.timeout(15000),
      });
      if (!res.ok) return null;
      const data = await res.json();
      const text = data?.content?.[0]?.text;
      if (typeof text !== 'string' || !text.trim()) return null;
      return { text: text.trim(), provider: config.provider, model: config.model };
    }

    return null;
  } catch {
    return null;
  }
}
