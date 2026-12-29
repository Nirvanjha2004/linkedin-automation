import { callAi, parseJsonFromAi, type AiRuntimeConfig } from '@/lib/ai/provider';

export interface WebhookFilterOptions {
  warm_only?: boolean | null;
  ai_enrich?: boolean | null;
}

const COLD_SENTIMENTS = new Set(['not interested', 'wrong person']);

/**
 * Returns false when a webhook has `warm_only` enabled and a `lead.replied`
 * event carries a negative/cold sentiment. All other events pass through.
 */
export function shouldSendWebhookForEvent(
  hook: WebhookFilterOptions,
  event: string,
  data: Record<string, unknown>
): boolean {
  if (!hook.warm_only || event !== 'lead.replied') return true;
  const rawSentiment = typeof data.ai_sentiment === 'string' ? data.ai_sentiment.trim().toLowerCase() : '';
  if (!rawSentiment) return true;
  return !COLD_SENTIMENTS.has(rawSentiment);
}

/**
 * Enriches an outbound webhook payload with a concise `ai_summary` and
 * `suggested_next_step`. Uses live LLM when configured, with deterministic fallback.
 */
export async function enrichWebhookPayloadWithAi(
  event: string,
  data: Record<string, unknown>,
  config: AiRuntimeConfig
): Promise<Record<string, unknown>> {
  const existingSummary = typeof data.ai_summary === 'string' ? data.ai_summary.trim() : '';
  const existingNext = typeof data.ai_next_step === 'string' ? data.ai_next_step.trim() : '';
  if (existingSummary && existingNext) {
    return {
      ...data,
      suggested_next_step: data.suggested_next_step ?? existingNext,
    };
  }

  const aiResult = await callAi(
    {
      system:
        'Summarize this outreach webhook event for a Slack/CRM notification in plain English. Return strict JSON: {"ai_summary":"max 20 words","suggested_next_step":"max 12 words"}.',
      prompt: JSON.stringify({ event, data }),
      jsonMode: true,
      temperature: 0.2,
      maxTokens: 120,
    },
    config
  );

  if (aiResult) {
    const parsed = parseJsonFromAi<{ ai_summary?: string; suggested_next_step?: string }>(aiResult.text);
    if (parsed?.ai_summary?.trim()) {
      return {
        ...data,
        ai_summary: parsed.ai_summary.trim(),
        suggested_next_step: parsed.suggested_next_step?.trim() || existingNext || 'Review lead in OutreachIQ',
      };
    }
  }

  const leadName =
    (typeof data.full_name === 'string' && data.full_name) ||
    (typeof data.lead_name === 'string' && data.lead_name) ||
    (typeof data.first_name === 'string' && data.first_name) ||
    'Lead';
  const company = typeof data.company === 'string' && data.company ? ` (${data.company})` : '';
  const sentiment = typeof data.ai_sentiment === 'string' ? data.ai_sentiment : '';
  const preview =
    typeof data.message_preview === 'string'
      ? data.message_preview
      : typeof data.content_text === 'string'
        ? data.content_text
        : '';

  if (event === 'lead.replied') {
    const sentimentLabel = sentiment ? ` — tagged ${sentiment}` : '';
    const snippet = preview ? `: "${preview.slice(0, 80)}${preview.length > 80 ? '…' : ''}"` : '';
    const nextStep =
      existingNext ||
      (sentiment.toLowerCase() === 'hot lead'
        ? 'Send calendar link immediately'
        : sentiment.toLowerCase() === 'follow up'
          ? 'Schedule follow-up reminder'
          : sentiment.toLowerCase() === 'not interested'
            ? 'Close loop politely and stop sequence'
            : 'Open Unibox and reply within 1 hour');

    return {
      ...data,
      ai_summary: existingSummary || `${leadName}${company} replied${sentimentLabel}${snippet}`,
      suggested_next_step: nextStep,
    };
  }

  if (event === 'lead.connected') {
    return {
      ...data,
      ai_summary: existingSummary || `${leadName}${company} accepted your LinkedIn connection request.`,
      suggested_next_step: existingNext || 'Send personalized opening DM or 20s voice note',
    };
  }

  if (event === 'lead.message_sent') {
    return {
      ...data,
      ai_summary: existingSummary || `Message delivered to ${leadName}${company}.`,
      suggested_next_step: existingNext || 'Wait for reply before sending follow-up',
    };
  }

  return {
    ...data,
    ai_summary: existingSummary || `Outreach event "${event}" triggered for ${leadName}${company}.`,
    suggested_next_step: existingNext || 'Review campaign performance in Analytics',
  };
}
