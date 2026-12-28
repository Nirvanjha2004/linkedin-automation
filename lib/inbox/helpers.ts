export const PIPELINE_STAGES = [
  'Interested',
  'Booked',
  'Follow up later',
  'Not Interested',
] as const;

export type PipelineStage = (typeof PIPELINE_STAGES)[number];

export const STAGE_COLORS: Record<PipelineStage, string> = {
  Interested: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  Booked: 'bg-indigo-50 text-indigo-700 ring-indigo-200',
  'Follow up later': 'bg-amber-50 text-amber-700 ring-amber-200',
  'Not Interested': 'bg-zinc-100 text-zinc-600 ring-zinc-200',
};

export const REPLY_SNIPPETS: Array<{ label: string; body: string }> = [
  {
    label: 'Book a quick call',
    body: 'Hi {{first_name}}, great hearing from you! Would you be open to a quick 15-minute chat this week? Happy to work around your schedule.',
  },
  {
    label: 'Share more info',
    body: 'Thanks for replying, {{first_name}}! Here is a quick overview of how we help teams like yours — happy to answer any questions.',
  },
  {
    label: 'Follow up later',
    body: 'Totally understand, {{first_name}}! Mind if I check back in next month when timing is better?',
  },
  {
    label: 'Warm thank-you',
    body: 'Appreciate the response, {{first_name}} — wishing you a great week ahead!',
  },
];

export interface InboxFilterableConversation {
  id: string;
  unread_count: number;
  last_message_preview: string;
  lead: { id: string; name: string; tags?: string[] | null };
  account: { id: string; name: string };
}

export interface InboxFilterOptions {
  search?: string;
  unreadOnly?: boolean;
  stage?: PipelineStage | 'all' | null;
}

const STAGE_SET = new Set<string>(PIPELINE_STAGES);

export function getLeadStage(tags?: string[] | null): PipelineStage | null {
  if (!tags?.length) return null;
  const found = tags.find((t) => STAGE_SET.has(t));
  return (found as PipelineStage) ?? null;
}

export function toggleLeadStageTag(
  currentTags: string[] | null | undefined,
  stage: PipelineStage
): string[] {
  const existing = currentTags ?? [];
  const alreadyActive = existing.includes(stage);
  const withoutStages = existing.filter((t) => !STAGE_SET.has(t));
  return alreadyActive ? withoutStages : [...withoutStages, stage];
}

export function filterConversations<T extends InboxFilterableConversation>(
  conversations: T[],
  options: InboxFilterOptions
): T[] {
  const query = options.search?.trim().toLowerCase() ?? '';
  const unreadOnly = Boolean(options.unreadOnly);
  const stage = options.stage && options.stage !== 'all' ? options.stage : null;

  return conversations.filter((conv) => {
    if (unreadOnly && conv.unread_count <= 0) return false;
    if (stage && getLeadStage(conv.lead.tags) !== stage) return false;
    if (query) {
      const hay = `${conv.lead.name} ${conv.last_message_preview} ${conv.account.name}`.toLowerCase();
      if (!hay.includes(query)) return false;
    }
    return true;
  });
}

export function formatReplySnippet(body: string, leadName: string): string {
  const firstName = leadName.trim().split(/\s+/)[0] || 'there';
  return body.replace(/\{\{first_name\}\}/gi, firstName);
}
