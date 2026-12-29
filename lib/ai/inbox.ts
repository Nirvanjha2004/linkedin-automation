import { callAi, parseJsonFromAi, type AiRuntimeConfig, type AiTone } from '@/lib/ai/provider';
import type { PipelineStage } from '@/lib/inbox/helpers';

export type ReplySentiment =
  | 'Interested'
  | 'Booked'
  | 'Follow up later'
  | 'Not Interested'
  | 'Referred'
  | 'Wrong person';

export interface ReplyAnalysisResult {
  sentiment: ReplySentiment;
  pipeline_stage: PipelineStage | null;
  confidence: number;
  suggested_next_step: string;
  snoozed_until: string | null;
  snooze_reason: string | null;
  source: 'llm' | 'heuristic';
}

export interface DraftReplyOption {
  label: string;
  tone: string;
  body: string;
}

export interface DraftRepliesResult {
  drafts: DraftReplyOption[];
  source: 'llm' | 'heuristic';
}

export interface ThreadSummaryResult {
  bullets: string[];
  next_step: string;
  source: 'llm' | 'heuristic';
}

export interface ThreadMessageLike {
  direction: 'inbound' | 'outbound';
  content_text: string;
  sent_at?: string;
}

/**
 * Detects future timing cues in a prospect's reply (e.g., "next month", "in 2 weeks", "Q2").
 */
export function detectSnoozeReminder(
  text: string,
  now: Date = new Date()
): { snoozed_until: string; snooze_reason: string } | null {
  const lower = text.toLowerCase();

  const weeksMatch = lower.match(/\bin\s+(\d{1,2})\s+weeks?\b/);
  if (weeksMatch) {
    const weeks = Math.max(1, Math.min(16, parseInt(weeksMatch[1], 10)));
    const target = new Date(now.getTime() + weeks * 7 * 24 * 60 * 60 * 1000);
    return {
      snoozed_until: target.toISOString(),
      snooze_reason: `Asked to revisit in ${weeks} week${weeks > 1 ? 's' : ''}`,
    };
  }

  const daysMatch = lower.match(/\bin\s+(\d{1,2})\s+days?\b/);
  if (daysMatch) {
    const days = Math.max(1, Math.min(90, parseInt(daysMatch[1], 10)));
    const target = new Date(now.getTime() + days * 24 * 60 * 60 * 1000);
    return {
      snoozed_until: target.toISOString(),
      snooze_reason: `Asked to revisit in ${days} day${days > 1 ? 's' : ''}`,
    };
  }

  if (/\bnext week\b/.test(lower)) {
    const target = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
    return { snoozed_until: target.toISOString(), snooze_reason: 'Asked to follow up next week' };
  }

  if (/\bnext month\b/.test(lower)) {
    const target = new Date(now);
    target.setMonth(target.getMonth() + 1);
    return { snoozed_until: target.toISOString(), snooze_reason: 'Asked to follow up next month' };
  }

  if (/\bnext quarter\b/.test(lower)) {
    const target = new Date(now);
    target.setMonth(target.getMonth() + 3);
    return { snoozed_until: target.toISOString(), snooze_reason: 'Asked to follow up next quarter' };
  }

  const qMatch = lower.match(/\bq([1-4])\b/);
  if (qMatch && /(reach out|circle back|check back|ping|follow up|talk|busy|timing)/.test(lower)) {
    const q = parseInt(qMatch[1], 10);
    const startMonth = (q - 1) * 3;
    let year = now.getFullYear();
    const target = new Date(Date.UTC(year, startMonth, 2, 9, 0, 0));
    if (target.getTime() <= now.getTime()) {
      year += 1;
      target.setUTCFullYear(year);
    }
    return {
      snoozed_until: target.toISOString(),
      snooze_reason: `Asked to reconnect in Q${q} ${year}`,
    };
  }

  return null;
}

export function classifyReplyHeuristic(
  text: string,
  now: Date = new Date()
): ReplyAnalysisResult {
  const lower = text.toLowerCase();
  const snooze = detectSnoozeReminder(text, now);

  if (/(booked|scheduled|sent.*invite|on the calendar|grabbed a slot|confirmed for)/.test(lower)) {
    return {
      sentiment: 'Booked',
      pipeline_stage: 'Booked',
      confidence: 0.9,
      suggested_next_step: 'Prepare brief agenda ahead of the call.',
      snoozed_until: null,
      snooze_reason: null,
      source: 'heuristic',
    };
  }

  if (/(wrong person|not the right person|don't handle|dont handle|no longer at|left the company)/.test(lower)) {
    return {
      sentiment: 'Wrong person',
      pipeline_stage: 'Not Interested',
      confidence: 0.85,
      suggested_next_step: 'Ask who owns this internally and thank them.',
      snoozed_until: null,
      snooze_reason: null,
      source: 'heuristic',
    };
  }

  if (/(looping in|introduc|forward.*to|reach out to|talk to my|cc'd|check with @)/.test(lower)) {
    return {
      sentiment: 'Referred',
      pipeline_stage: 'Interested',
      confidence: 0.84,
      suggested_next_step: 'Thank them for the referral and reach out to the named contact.',
      snoozed_until: null,
      snooze_reason: null,
      source: 'heuristic',
    };
  }

  if (/(not interested|no thanks|no thank you|remove me|unsubscribe|stop messaging|pass for now|not looking)/.test(lower)) {
    return {
      sentiment: 'Not Interested',
      pipeline_stage: 'Not Interested',
      confidence: 0.88,
      suggested_next_step: 'Close thread politely and skip future follow-ups.',
      snoozed_until: null,
      snooze_reason: null,
      source: 'heuristic',
    };
  }

  if (snooze || /(later|swamped|busy right now|not the right time|check back|revisit|in a few months)/.test(lower)) {
    return {
      sentiment: 'Follow up later',
      pipeline_stage: 'Follow up later',
      confidence: 0.82,
      suggested_next_step: snooze
        ? `Snooze until ${new Date(snooze.snoozed_until).toLocaleDateString()} and send a light check-in.`
        : 'Confirm timing and check back in 30 days.',
      snoozed_until: snooze?.snoozed_until ?? null,
      snooze_reason: snooze?.snooze_reason ?? null,
      source: 'heuristic',
    };
  }

  if (/(interested|let's chat|lets chat|sounds good|send.*info|pricing|demo|walkthrough|works for|call|meet|tell me more|happy to|yes|sure)/.test(lower)) {
    return {
      sentiment: 'Interested',
      pipeline_stage: 'Interested',
      confidence: 0.86,
      suggested_next_step: 'Reply quickly with 2 concrete time slots or your booking link.',
      snoozed_until: null,
      snooze_reason: null,
      source: 'heuristic',
    };
  }

  return {
    sentiment: 'Interested',
    pipeline_stage: null,
    confidence: 0.55,
    suggested_next_step: 'Review reply and respond conversationally.',
    snoozed_until: null,
    snooze_reason: null,
    source: 'heuristic',
  };
}

function sentimentToPipelineStage(sentiment: ReplySentiment): PipelineStage | null {
  switch (sentiment) {
    case 'Interested':
    case 'Referred':
      return 'Interested';
    case 'Booked':
      return 'Booked';
    case 'Follow up later':
      return 'Follow up later';
    case 'Not Interested':
    case 'Wrong person':
      return 'Not Interested';
    default:
      return null;
  }
}

export async function analyzeReplyWithAi(
  latestInboundText: string,
  config: AiRuntimeConfig,
  now: Date = new Date()
): Promise<ReplyAnalysisResult> {
  const heuristic = classifyReplyHeuristic(latestInboundText, now);

  const aiResult = await callAi(
    {
      system:
        'Classify a LinkedIn prospect reply into strict JSON with keys: "sentiment" (one of "Interested", "Booked", "Follow up later", "Not Interested", "Referred", "Wrong person"), "confidence" (0..1), "suggested_next_step" (short action under 110 chars), "snooze_days" (integer days to wait if they asked to follow up later, or null).',
      prompt: JSON.stringify({ today: now.toISOString(), reply: latestInboundText }),
      jsonMode: true,
      temperature: 0.1,
      maxTokens: 200,
    },
    config
  );

  if (aiResult) {
    const parsed = parseJsonFromAi<{
      sentiment?: ReplySentiment;
      confidence?: number;
      suggested_next_step?: string;
      snooze_days?: number | null;
    }>(aiResult.text);
    const validSentiments = new Set<ReplySentiment>([
      'Interested',
      'Booked',
      'Follow up later',
      'Not Interested',
      'Referred',
      'Wrong person',
    ]);
    if (parsed?.sentiment && validSentiments.has(parsed.sentiment)) {
      const snoozeFromDays =
        typeof parsed.snooze_days === 'number' && parsed.snooze_days > 0
          ? new Date(now.getTime() + Math.min(180, parsed.snooze_days) * 86400000).toISOString()
          : null;
      return {
        sentiment: parsed.sentiment,
        pipeline_stage: sentimentToPipelineStage(parsed.sentiment),
        confidence: typeof parsed.confidence === 'number' ? Math.max(0, Math.min(1, parsed.confidence)) : 0.85,
        suggested_next_step: parsed.suggested_next_step?.trim() || heuristic.suggested_next_step,
        snoozed_until: snoozeFromDays ?? heuristic.snoozed_until,
        snooze_reason: snoozeFromDays
          ? `Follow up in ${Math.round(parsed.snooze_days!)} days`
          : heuristic.snooze_reason,
        source: 'llm',
      };
    }
  }

  return heuristic;
}

export async function generateDraftRepliesWithAi(
  messages: ThreadMessageLike[],
  context: { leadName: string; offerContext?: string; tone?: AiTone },
  config: AiRuntimeConfig
): Promise<DraftRepliesResult> {
  const firstName = context.leadName.trim().split(/\s+/)[0] || 'there';
  const lastInbound = [...messages].reverse().find((m) => m.direction === 'inbound')?.content_text ?? '';
  const analysis = classifyReplyHeuristic(lastInbound);

  const aiResult = await callAi(
    {
      system:
        `You are drafting 2 concise LinkedIn DM reply options for a human to review and send. Tone: ${context.tone ?? 'founder'}. Keep each option under 320 chars, natural, zero hype, no emojis. Return strict JSON: {"drafts": [{"label": "short title", "tone": "direct|warm", "body": "message"}]}.`,
      prompt: JSON.stringify({
        lead_name: context.leadName,
        offer_context: context.offerContext || '',
        sentiment: analysis.sentiment,
        recent_messages: messages.slice(-8),
      }),
      jsonMode: true,
      temperature: 0.5,
      maxTokens: 420,
    },
    config
  );

  if (aiResult) {
    const parsed = parseJsonFromAi<{ drafts?: DraftReplyOption[] }>(aiResult.text);
    if (Array.isArray(parsed?.drafts) && parsed.drafts.length > 0) {
      return {
        drafts: parsed.drafts.slice(0, 2).map((d) => ({
          label: String(d.label || 'Suggested reply'),
          tone: String(d.tone || context.tone || 'founder'),
          body: String(d.body || '').trim(),
        })),
        source: 'llm',
      };
    }
  }

  if (analysis.sentiment === 'Follow up later') {
    return {
      drafts: [
        {
          label: 'Confirm future check-in',
          tone: 'warm',
          body: `Totally understand, ${firstName}! I'll make a note to check back in when timing is better. Wishing you a great stretch ahead.`,
        },
        {
          label: 'Drop a light resource',
          tone: 'direct',
          body: `Makes complete sense, ${firstName}. Mind if I send a 2-minute summary now so you have it handy whenever you revisit?`,
        },
      ],
      source: 'heuristic',
    };
  }

  if (analysis.sentiment === 'Not Interested' || analysis.sentiment === 'Wrong person') {
    return {
      drafts: [
        {
          label: 'Polite close',
          tone: 'warm',
          body: `Appreciate the quick heads-up, ${firstName}! Won't bother you again — wishing you and the team the best.`,
        },
        {
          label: 'Ask for right contact',
          tone: 'direct',
          body: `Got it, thanks ${firstName}! By chance, is there someone else on your team who handles this?`,
        },
      ],
      source: 'heuristic',
    };
  }

  return {
    drafts: [
      {
        label: 'Book a 15-min chat',
        tone: 'direct',
        body: `Great hearing from you, ${firstName}! Would tomorrow afternoon or Thursday morning work for a quick 15-minute walkthrough?`,
      },
      {
        label: 'Share quick context first',
        tone: 'warm',
        body: `Thanks for replying, ${firstName}! Happy to walk through it live or drop a 3-bullet overview right here — whichever is easier for you.`,
      },
    ],
    source: 'heuristic',
  };
}

export async function summarizeConversationWithAi(
  messages: ThreadMessageLike[],
  leadName: string,
  config: AiRuntimeConfig
): Promise<ThreadSummaryResult> {
  const aiResult = await callAi(
    {
      system:
        'Summarize a LinkedIn sales conversation into strict JSON with keys: "bullets" (array of exactly 2 crisp factual sentences) and "next_step" (1 short recommended action).',
      prompt: JSON.stringify({ lead_name: leadName, messages: messages.slice(-16) }),
      jsonMode: true,
      temperature: 0.2,
      maxTokens: 220,
    },
    config
  );

  if (aiResult) {
    const parsed = parseJsonFromAi<{ bullets?: string[]; next_step?: string }>(aiResult.text);
    if (Array.isArray(parsed?.bullets) && parsed.bullets.length > 0) {
      return {
        bullets: parsed.bullets.slice(0, 2).map((b) => String(b).trim()),
        next_step: typeof parsed.next_step === 'string' ? parsed.next_step.trim() : 'Review thread and reply.',
        source: 'llm',
      };
    }
  }

  const inbound = messages.filter((m) => m.direction === 'inbound');
  const outbound = messages.filter((m) => m.direction === 'outbound');
  const lastIn = inbound[inbound.length - 1]?.content_text?.trim() || '';
  const analysis = classifyReplyHeuristic(lastIn);

  const bullet1 = `${messages.length} message${messages.length === 1 ? '' : 's'} exchanged (${outbound.length} sent, ${inbound.length} received).`;
  const bullet2 = lastIn
    ? `${leadName}'s latest reply (${analysis.sentiment}): "${lastIn.slice(0, 110)}${lastIn.length > 110 ? '…' : ''}"`
    : `Waiting on ${leadName}'s first reply to your outreach.`;

  return {
    bullets: [bullet1, bullet2],
    next_step: lastIn ? analysis.suggested_next_step : 'Wait for reply or follow up after your sequence delay.',
    source: 'heuristic',
  };
}
