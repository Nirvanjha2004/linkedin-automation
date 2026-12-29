import { callAi, parseJsonFromAi, type AiRuntimeConfig, type AiTone } from '@/lib/ai/provider';

export interface VoiceNoteLeadInput {
  first_name?: string | null;
  full_name?: string | null;
  company?: string | null;
  title?: string | null;
  headline?: string | null;
}

export interface VoiceNoteScriptResult {
  script: string;
  word_count: number;
  estimated_seconds: number;
  source: 'llm' | 'heuristic';
}

function estimateSpeakingSeconds(text: string): { wordCount: number; seconds: number } {
  const words = text.trim().split(/\s+/).filter(Boolean);
  // Natural calm LinkedIn voice-note pace ~2.4 words/sec (~145 wpm)
  const seconds = Math.max(5, Math.round(words.length / 2.4));
  return { wordCount: words.length, seconds };
}

export async function generateVoiceNoteScriptWithAi(
  lead: VoiceNoteLeadInput,
  context: { offerContext?: string; tone?: AiTone },
  config: AiRuntimeConfig
): Promise<VoiceNoteScriptResult> {
  const firstName =
    lead.first_name?.trim() ||
    lead.full_name?.trim().split(/\s+/)[0] ||
    'there';
  const company = lead.company?.trim() || 'your team';
  const title = lead.title?.trim() || '';

  const aiResult = await callAi(
    {
      system:
        `Write a natural, spoken ~20-second LinkedIn voice-note script (42 to 58 words) in a "${context.tone ?? 'founder'}" tone. No greeting fluff, no hashtags, no emojis, easy to read aloud in one take. End with a low-pressure close. Return strict JSON: {"script": "..."}.`,
      prompt: JSON.stringify({ lead, offer_context: context.offerContext || '' }),
      jsonMode: true,
      temperature: 0.55,
      maxTokens: 200,
    },
    config
  );

  if (aiResult) {
    const parsed = parseJsonFromAi<{ script?: string }>(aiResult.text);
    if (parsed?.script?.trim()) {
      const script = parsed.script.trim();
      const { wordCount, seconds } = estimateSpeakingSeconds(script);
      return { script, word_count: wordCount, estimated_seconds: seconds, source: 'llm' };
    }
  }

  const roleClause = title ? ` as ${title}` : '';
  const offerClause = context.offerContext?.trim()
    ? ` We ${context.offerContext.trim().replace(/^we\s+/i, '').replace(/\.$/, '')}.`
    : ' We help teams book warmer conversations without blasting generic templates.';

  const script = `Hey ${firstName}, thanks for connecting! Just wanted to drop a quick voice note instead of another long message. Saw what you're leading${roleClause} at ${company}.${offerClause} No rush at all — if it ever sounds relevant, feel free to reply here or grab a quick chat.`;

  const { wordCount, seconds } = estimateSpeakingSeconds(script);
  return { script, word_count: wordCount, estimated_seconds: seconds, source: 'heuristic' };
}
