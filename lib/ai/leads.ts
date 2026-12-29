import { callAi, parseJsonFromAi, type AiRuntimeConfig } from '@/lib/ai/provider';

export interface LeadResearchInput {
  first_name?: string | null;
  last_name?: string | null;
  full_name?: string | null;
  company?: string | null;
  title?: string | null;
  headline?: string | null;
  location?: string | null;
}

export interface LeadResearchResult {
  icp_score: number;
  icp_reason: string;
  ai_icebreaker: string;
  source: 'llm' | 'heuristic';
}

export interface NaturalLeadFilters {
  search: string;
  status: string;
  location: string;
  minIcpScore: number | null;
  excludeReplied: boolean;
  explanation: string;
  source: 'llm' | 'heuristic';
}

const STOP_WORDS = new Set([
  'show', 'me', 'find', 'get', 'list', 'all', 'leads', 'prospects', 'people',
  'in', 'at', 'from', 'who', 'that', 'have', 'havent', 'haven', 'not', 'yet',
  'with', 'and', 'or', 'for', 'the', 'a', 'an', 'my', 'their', 'is', 'are',
  'to', 'of', 'only', 'over', 'above', 'score', 'icp', 'fit', 'high', 'top',
  'replied', 'connected', 'pending', 'sent', 'messaged', 'failed', 'skipped',
  'location', 'based', 'living', 'without', 'no', 'reply', 'replies', 'message',
  'messages', 'invite', 'invites', 'connection', 'connections', 't',
]);

function extractFirstName(lead: LeadResearchInput): string {
  if (lead.first_name?.trim()) return lead.first_name.trim();
  const full = lead.full_name?.trim() || '';
  return full.split(/\s+/)[0] || 'there';
}

function buildHeuristicResearch(
  lead: LeadResearchInput,
  icpDescription: string
): LeadResearchResult {
  const firstName = extractFirstName(lead);
  const company = lead.company?.trim() || '';
  const title = lead.title?.trim() || '';
  const headline = lead.headline?.trim() || '';
  const haystack = `${title} ${headline} ${company} ${lead.location ?? ''}`.toLowerCase();

  let score = 50;
  const reasons: string[] = [];

  if (title) {
    score += 10;
    if (/(founder|co-founder|cto|ceo|vp|vice president|head of|director|chief)/.test(haystack)) {
      score += 15;
      reasons.push(`senior role (${title})`);
    } else {
      reasons.push(`role noted (${title})`);
    }
  }
  if (company) {
    score += 8;
    reasons.push(`at ${company}`);
  }
  if (headline) score += 5;

  const icpTokens = icpDescription
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 3 && !STOP_WORDS.has(w));

  const matched = [...new Set(icpTokens.filter((token) => haystack.includes(token)))];
  if (matched.length > 0) {
    score += Math.min(20, matched.length * 7);
    reasons.push(`matches ICP terms: ${matched.slice(0, 3).join(', ')}`);
  } else if (icpDescription.trim()) {
    score -= 10;
    reasons.push('limited overlap with ICP keywords');
  }

  score = Math.max(15, Math.min(98, Math.round(score)));

  let icebreaker: string;
  if (company && title) {
    icebreaker = `Saw what you're leading as ${title} at ${company} — always great connecting with folks building in that space.`;
  } else if (headline) {
    const snippet = headline.split(/[|•·—-]/)[0]?.trim().slice(0, 68) || headline.slice(0, 68);
    icebreaker = `Caught your work on "${snippet}" and thought it'd be worth connecting directly, ${firstName}.`;
  } else if (company) {
    icebreaker = `Been following ${company}'s momentum lately — would love to connect here, ${firstName}.`;
  } else {
    icebreaker = `Came across your profile and would love to connect and stay in touch, ${firstName}.`;
  }

  return {
    icp_score: score,
    icp_reason: reasons.length
      ? reasons.join(', ').replace(/^./, (c) => c.toUpperCase()) + '.'
      : 'Baseline score based on available profile fields.',
    ai_icebreaker: icebreaker,
    source: 'heuristic',
  };
}

/**
 * Generates an ICP fit score (0–100), a 1-sentence reason, and a personalized opening line
 * tailored to the user's ICP description and product offer context.
 */
export async function researchLeadWithAi(
  lead: LeadResearchInput,
  context: { icpDescription?: string; offerContext?: string },
  config: AiRuntimeConfig
): Promise<LeadResearchResult> {
  const icp = context.icpDescription?.trim() || '';
  const offer = context.offerContext?.trim() || '';

  const aiResult = await callAi(
    {
      system:
        'You are a B2B outbound researcher. Given a LinkedIn lead profile and the sender ICP/offer, return strict JSON with keys: "icp_score" (integer 0-100), "icp_reason" (concise single sentence, max 140 chars), "ai_icebreaker" (one specific, human, non-salesy opening sentence under 160 chars, no emojis, no buzzwords).',
      prompt: JSON.stringify({ lead, icp_description: icp || 'B2B decision makers', offer_context: offer }),
      jsonMode: true,
      temperature: 0.4,
      maxTokens: 280,
    },
    config
  );

  if (aiResult) {
    const parsed = parseJsonFromAi<{
      icp_score?: number;
      icp_reason?: string;
      ai_icebreaker?: string;
    }>(aiResult.text);
    if (
      parsed &&
      typeof parsed.icp_score === 'number' &&
      typeof parsed.icp_reason === 'string' &&
      typeof parsed.ai_icebreaker === 'string'
    ) {
      return {
        icp_score: Math.max(0, Math.min(100, Math.round(parsed.icp_score))),
        icp_reason: parsed.icp_reason.trim().slice(0, 200),
        ai_icebreaker: parsed.ai_icebreaker.trim().slice(0, 240),
        source: 'llm',
      };
    }
  }

  return buildHeuristicResearch(lead, icp);
}

export function parseNaturalQueryHeuristic(rawQuery: string): NaturalLeadFilters {
  const q = rawQuery.trim();
  const lower = q.toLowerCase();

  let status = '';
  let excludeReplied = false;
  let location = '';
  let minIcpScore: number | null = null;
  const explained: string[] = [];

  if (/(haven't replied|havent replied|not replied|no reply|without reply|unreplied)/.test(lower)) {
    excludeReplied = true;
    explained.push('excluding replied leads');
  } else if (/\breplied\b/.test(lower)) {
    status = 'replied';
    explained.push('status = replied');
  } else if (/\bconnected\b/.test(lower)) {
    status = 'connected';
    explained.push('status = connected');
  } else if (/\bpending\b/.test(lower)) {
    status = 'pending';
    explained.push('status = pending');
  } else if (/(invite sent|connection sent)/.test(lower)) {
    status = 'connection_sent';
    explained.push('status = connection_sent');
  } else if (/(messaged|message sent)/.test(lower)) {
    status = 'message_sent';
    explained.push('status = message_sent');
  } else if (/\bfailed\b/.test(lower)) {
    status = 'failed';
    explained.push('status = failed');
  }

  const scoreMatch = lower.match(/(?:score|icp)\s*(?:>|>=|over|above|at least)?\s*(\d{1,3})/);
  if (scoreMatch) {
    minIcpScore = Math.max(0, Math.min(100, parseInt(scoreMatch[1], 10)));
    explained.push(`ICP score >= ${minIcpScore}`);
  } else if (/(high fit|high icp|best fit|strong fit|top leads)/.test(lower)) {
    minIcpScore = 75;
    explained.push('ICP score >= 75');
  }

  const locMatch = q.match(/\b(?:in|from|based in)\s+([A-Za-z][A-Za-z\s]{1,24}?)(?=\s+(?:who|with|that|and|not|haven|without|over|above|score|icp)\b|$)/i);
  if (locMatch?.[1]) {
    location = locMatch[1].trim();
    explained.push(`location includes "${location}"`);
  }

  const locLowerTokens = new Set(location.toLowerCase().split(/\s+/).filter(Boolean));
  const searchTokens = lower
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 2 && !STOP_WORDS.has(w) && !locLowerTokens.has(w) && !/^\d+$/.test(w));

  const search = searchTokens.slice(0, 3).join(' ');
  if (search) explained.push(`keyword "${search}"`);

  return {
    search,
    status,
    location,
    minIcpScore,
    excludeReplied,
    explanation: explained.length ? `Filtered by: ${explained.join(' · ')}` : `Searching all fields for "${q}"`,
    source: 'heuristic',
  };
}

/**
 * Translates a plain-English lead query like "founders in London who haven't replied yet"
 * into structured query filters.
 */
export async function parseNaturalLanguageLeadQuery(
  rawQuery: string,
  config: AiRuntimeConfig
): Promise<NaturalLeadFilters> {
  const cleaned = rawQuery.trim();
  if (!cleaned) {
    return {
      search: '',
      status: '',
      location: '',
      minIcpScore: null,
      excludeReplied: false,
      explanation: 'Showing all leads',
      source: 'heuristic',
    };
  }

  const aiResult = await callAi(
    {
      system:
        'Convert a plain-English LinkedIn lead search into strict JSON with keys: "search" (keyword for name/title/company, or ""), "status" (one of "", "pending", "connection_sent", "connected", "message_sent", "followup_1_sent", "followup_2_sent", "replied", "completed", "failed", "skipped"), "location" (city/country string or ""), "minIcpScore" (integer 0-100 or null), "excludeReplied" (boolean), "explanation" (short human summary of filters).',
      prompt: cleaned,
      jsonMode: true,
      temperature: 0,
      maxTokens: 200,
    },
    config
  );

  if (aiResult) {
    const parsed = parseJsonFromAi<Partial<NaturalLeadFilters>>(aiResult.text);
    if (parsed && typeof parsed.explanation === 'string') {
      return {
        search: typeof parsed.search === 'string' ? parsed.search.trim() : '',
        status: typeof parsed.status === 'string' ? parsed.status.trim() : '',
        location: typeof parsed.location === 'string' ? parsed.location.trim() : '',
        minIcpScore: typeof parsed.minIcpScore === 'number' ? Math.max(0, Math.min(100, Math.round(parsed.minIcpScore))) : null,
        excludeReplied: Boolean(parsed.excludeReplied),
        explanation: parsed.explanation.trim(),
        source: 'llm',
      };
    }
  }

  return parseNaturalQueryHeuristic(cleaned);
}
