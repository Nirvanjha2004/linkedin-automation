import { callAi, parseJsonFromAi, type AiRuntimeConfig, type AiTone } from '@/lib/ai/provider';

export interface CopyRiskResult {
  score: number; // 0 (high risk) – 100 (clean & human)
  level: 'low' | 'medium' | 'high';
  flags: string[];
  suggestion: string;
  source: 'llm' | 'heuristic';
}

export interface CopyRewriteResult {
  rewritten: string;
  changes_summary: string;
  source: 'llm' | 'heuristic';
}

export interface SpintaxResult {
  spintax: string;
  variations_count: number;
  source: 'llm' | 'heuristic';
}

const SALESY_CLICHES = [
  'i hope this finds you well',
  'synergy',
  'circle back',
  'just checking in',
  'bump this to the top',
  'revolutionize',
  'game-changer',
  'game changer',
  'guaranteed',
  'act now',
  'limited time',
  'quick favor',
  'pick your brain',
  '10x',
  'leverage',
  'cutting-edge',
];

/**
 * Computes a deterministic reply-risk & spam check for LinkedIn outreach copy.
 */
export function evaluateCopyRiskHeuristic(
  text: string,
  stepType: 'connection_request' | 'message' = 'message'
): CopyRiskResult {
  const trimmed = text.trim();
  const lower = trimmed.toLowerCase();
  const flags: string[] = [];
  let score = 96;

  if (!trimmed) {
    return {
      score: 0,
      level: 'high',
      flags: ['Message is empty'],
      suggestion: 'Write a short, conversational opener mentioning why you are reaching out.',
      source: 'heuristic',
    };
  }

  for (const phrase of SALESY_CLICHES) {
    if (lower.includes(phrase)) {
      score -= 10;
      flags.push(`Templated phrase: "${phrase}"`);
    }
  }

  if (stepType === 'connection_request' && trimmed.length > 300) {
    score -= 25;
    flags.push(`Exceeds LinkedIn 300-character limit (${trimmed.length}/300)`);
  } else if (stepType === 'connection_request' && trimmed.length > 260) {
    score -= 6;
    flags.push('Near the 300-character connection note cap');
  } else if (stepType === 'message' && trimmed.length > 600) {
    score -= 12;
    flags.push(`Long DM (${trimmed.length} chars) — shorter notes get more replies`);
  }

  const linkCount = (trimmed.match(/https?:\/\/\S+/gi) || []).length;
  if (linkCount > 0) {
    score -= stepType === 'connection_request' ? 20 : 8 * linkCount;
    flags.push(
      stepType === 'connection_request'
        ? 'Contains a URL in a connection note (lowers acceptance rate)'
        : `Contains ${linkCount} external link${linkCount > 1 ? 's' : ''} — avoid links on first touch`
    );
  }

  const exclamations = (trimmed.match(/!/g) || []).length;
  if (exclamations >= 3) {
    score -= 8;
    flags.push('Too many exclamation marks');
  }

  if (!/\{\{[a-zA-Z0-9_]+\}\}/.test(trimmed)) {
    score -= 8;
    flags.push('No personalization variable ({{first_name}}, {{company}}, or {{icebreaker}})');
  }

  if (!/\?/.test(trimmed) && stepType === 'message') {
    score -= 6;
    flags.push('No clear question or soft CTA to reply to');
  }

  score = Math.max(10, Math.min(100, score));
  const level: CopyRiskResult['level'] =
    score >= 80 ? 'low' : score >= 55 ? 'medium' : 'high';

  const suggestion =
    flags.length === 0
      ? 'Clean, short, and conversational — ready to send.'
      : stepType === 'connection_request'
        ? 'Keep connection notes under 220 characters, drop links, and lead with a genuine reason to connect.'
        : 'Trim fluff, replace clichés with a concrete observation, and end with one easy yes/no question.';

  return { score, level, flags, suggestion, source: 'heuristic' };
}

function rewriteHeuristic(
  text: string,
  tone: AiTone,
  stepType: 'connection_request' | 'message'
): CopyRewriteResult {
  let out = text.trim();
  for (const phrase of SALESY_CLICHES) {
    const re = new RegExp(`\\b${phrase.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b[,!.]?\\s*`, 'gi');
    out = out.replace(re, '');
  }
  out = out.replace(/\s{2,}/g, ' ').replace(/!{2,}/g, '.').trim();

  if (!out) {
    out =
      stepType === 'connection_request'
        ? "Hi {{first_name}}, saw your work at {{company}} — would love to connect here."
        : "Hey {{first_name}}, thanks for connecting! Curious how you're handling outbound at {{company}} right now?";
  }

  if (tone === 'direct' && stepType === 'message' && !out.includes('?')) {
    out = `${out} Worth a quick 10-min chat?`;
  } else if (tone === 'casual' && /^dear\s+/i.test(out)) {
    out = out.replace(/^dear\s+/i, 'Hey ');
  } else if (tone === 'founder' && !out.toLowerCase().includes('hi ') && !out.toLowerCase().includes('hey ')) {
    out = `Hey {{first_name}} — ${out}`;
  }

  if (stepType === 'connection_request' && out.length > 295) {
    out = out.slice(0, 292).trim() + '…';
  }

  return {
    rewritten: out,
    changes_summary: `Tightened copy in ${tone} tone and removed templated phrasing.`,
    source: 'heuristic',
  };
}

function spintaxHeuristic(
  text: string,
  stepType: 'connection_request' | 'message'
): SpintaxResult {
  let out = text.trim();
  let variations = 1;

  if (/^(hi|hey|hello)\b/i.test(out)) {
    out = out.replace(/^(hi|hey|hello)\b/i, '{Hi|Hey|Hello}');
    variations *= 3;
  }
  if (/would love to connect/i.test(out)) {
    out = out.replace(/would love to connect/i, '{would love to connect|happy to connect|let’s connect}');
    variations *= 3;
  }
  if (/thanks for connecting/i.test(out)) {
    out = out.replace(/thanks for connecting/i, '{Thanks for connecting|Appreciate the connection|Great connecting}');
    variations *= 3;
  }
  if (/quick (15|10)[- ]?min(ute)? chat/i.test(out)) {
    out = out.replace(
      /quick (15|10)[- ]?min(ute)? chat/i,
      '{quick 15-min chat|brief call|short intro chat}'
    );
    variations *= 3;
  }

  if (variations === 1 && out.length > 0) {
    out = `{Hi|Hey|Hello} ${out.replace(/^\{[^}]+\}\s*/, '')}`.trim();
    variations = 3;
  }

  if (stepType === 'connection_request' && out.length > 300) {
    out = text.trim();
    variations = 1;
  }

  return { spintax: out, variations_count: variations, source: 'heuristic' };
}

export async function rewriteCopyWithAi(
  text: string,
  options: { tone: AiTone; stepType: 'connection_request' | 'message'; offerContext?: string },
  config: AiRuntimeConfig
): Promise<CopyRewriteResult> {
  const limitNote =
    options.stepType === 'connection_request'
      ? 'STRICTLY under 290 characters total (including {{variables}}).'
      : 'Keep concise (under 450 characters), ending with one easy question.';

  const aiResult = await callAi(
    {
      system: `You are an expert B2B LinkedIn outbound copywriter. Rewrite the draft message to sound genuinely human, non-salesy, and sharp in a "${options.tone}" tone. Preserve all {{variables}} and existing {a|b} Spintax. ${limitNote} Return strict JSON with keys: "rewritten", "changes_summary".`,
      prompt: JSON.stringify({ draft: text, offer_context: options.offerContext || '' }),
      jsonMode: true,
      temperature: 0.55,
      maxTokens: 320,
    },
    config
  );

  if (aiResult) {
    const parsed = parseJsonFromAi<{ rewritten?: string; changes_summary?: string }>(aiResult.text);
    if (parsed?.rewritten) {
      return {
        rewritten:
          options.stepType === 'connection_request'
            ? parsed.rewritten.trim().slice(0, 300)
            : parsed.rewritten.trim(),
        changes_summary: parsed.changes_summary?.trim() || `Rewritten in ${options.tone} tone.`,
        source: 'llm',
      };
    }
  }

  return rewriteHeuristic(text, options.tone, options.stepType);
}

export async function checkCopyRiskWithAi(
  text: string,
  stepType: 'connection_request' | 'message',
  config: AiRuntimeConfig
): Promise<CopyRiskResult> {
  const heuristic = evaluateCopyRiskHeuristic(text, stepType);

  const aiResult = await callAi(
    {
      system:
        'Audit a LinkedIn outreach message for spammy or templated phrasing that lowers reply rates. Return strict JSON with keys: "score" (integer 0-100 where 100 is most human/effective), "level" ("low" | "medium" | "high" risk), "flags" (array of up to 4 short strings), "suggestion" (1 concise improvement tip).',
      prompt: JSON.stringify({ step_type: stepType, message: text }),
      jsonMode: true,
      temperature: 0.2,
      maxTokens: 280,
    },
    config
  );

  if (aiResult) {
    const parsed = parseJsonFromAi<Partial<CopyRiskResult>>(aiResult.text);
    if (parsed && typeof parsed.score === 'number' && typeof parsed.suggestion === 'string') {
      const score = Math.max(0, Math.min(100, Math.round(parsed.score)));
      const level: CopyRiskResult['level'] =
        score >= 80 ? 'low' : score >= 55 ? 'medium' : 'high';
      return {
        score,
        level,
        flags: Array.isArray(parsed.flags) ? parsed.flags.slice(0, 4).map(String) : heuristic.flags,
        suggestion: parsed.suggestion.trim(),
        source: 'llm',
      };
    }
  }

  return heuristic;
}

export async function generateAutoSpintaxWithAi(
  text: string,
  stepType: 'connection_request' | 'message',
  config: AiRuntimeConfig
): Promise<SpintaxResult> {
  const aiResult = await callAi(
    {
      system:
        'Add subtle, natural single-brace Spintax variations like {Hi|Hey|Hello} to a LinkedIn outreach message to prevent repetitive sends. NEVER modify double-brace {{variables}}. Return strict JSON with keys: "spintax" (string), "variations_count" (integer estimate).',
      prompt: JSON.stringify({ step_type: stepType, message: text }),
      jsonMode: true,
      temperature: 0.5,
      maxTokens: 320,
    },
    config
  );

  if (aiResult) {
    const parsed = parseJsonFromAi<{ spintax?: string; variations_count?: number }>(aiResult.text);
    if (parsed?.spintax) {
      return {
        spintax: parsed.spintax.trim(),
        variations_count: Math.max(1, Math.round(parsed.variations_count ?? 3)),
        source: 'llm',
      };
    }
  }

  return spintaxHeuristic(text, stepType);
}

/**
 * Selects A or B variant for A/B-enabled steps.
 * Splits 50/50 until at least `minSamplesPerVariant` sends exist on both sides,
 * then automatically shifts 80% of traffic toward the higher reply-rate winner.
 */
export function pickAbVariant(
  stats?: {
    aSent: number;
    aReplied: number;
    bSent: number;
    bReplied: number;
    minSamplesPerVariant?: number;
  },
  randomFn: () => number = Math.random
): 'A' | 'B' {
  if (!stats) return randomFn() < 0.5 ? 'A' : 'B';

  const minSamples = stats.minSamplesPerVariant ?? 15;
  if (stats.aSent < minSamples || stats.bSent < minSamples) {
    return randomFn() < 0.5 ? 'A' : 'B';
  }

  const rateA = stats.aReplied / Math.max(1, stats.aSent);
  const rateB = stats.bReplied / Math.max(1, stats.bSent);

  if (rateA === rateB) return randomFn() < 0.5 ? 'A' : 'B';
  const winner: 'A' | 'B' = rateA > rateB ? 'A' : 'B';
  const loser: 'A' | 'B' = winner === 'A' ? 'B' : 'A';
  return randomFn() < 0.8 ? winner : loser;
}
