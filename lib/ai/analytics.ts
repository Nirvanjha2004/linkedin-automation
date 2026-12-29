import { callAi, parseJsonFromAi, type AiRuntimeConfig } from '@/lib/ai/provider';

export interface DigestCampaignInput {
  id: string;
  name: string;
  status: string;
  total_leads: number;
  connected: number;
  message_sent: number;
  replied: number;
  failed: number;
  has_links_in_copy?: boolean;
}

export interface AbVariantSummary {
  campaign_id: string;
  campaign_name: string;
  a_sent: number;
  a_replied: number;
  b_sent: number;
  b_replied: number;
  winner: 'A' | 'B' | 'tie' | 'collecting';
}

export interface DigestInsight {
  title: string;
  detail: string;
  type: 'positive' | 'warning' | 'opportunity';
  action: string;
}

export interface CampaignDigestResult {
  headline: string;
  insights: DigestInsight[];
  ab_results: AbVariantSummary[];
  source: 'llm' | 'heuristic';
}

export function buildDigestHeuristic(
  campaigns: DigestCampaignInput[],
  abResults: AbVariantSummary[],
  bestWeekday?: string | null
): CampaignDigestResult {
  const totalLeads = campaigns.reduce((s, c) => s + c.total_leads, 0);
  const totalConnected = campaigns.reduce((s, c) => s + c.connected, 0);
  const totalMessaged = campaigns.reduce((s, c) => s + c.message_sent, 0);
  const totalReplied = campaigns.reduce((s, c) => s + c.replied, 0);
  const totalFailed = campaigns.reduce((s, c) => s + c.failed, 0);

  if (totalLeads === 0) {
    return {
      headline: 'No campaign volume yet — launch your first list to unlock AI coaching.',
      insights: [
        {
          title: 'Start with a focused 50-lead list',
          detail: 'Smaller, ICP-matched cohorts consistently outperform large generic imports.',
          type: 'opportunity',
          action: 'Run AI Research after uploading CSV to filter out low-fit prospects.',
        },
        {
          title: 'Keep connection notes short & link-free',
          detail: 'First-touch notes under 200 characters without URLs earn higher acceptance.',
          type: 'positive',
          action: 'Use “Check Risk” in the Sequence Builder before activating.',
        },
        {
          title: 'Test two openers with A/B mode',
          detail: 'Comparing a direct opener vs. a profile-based opener accelerates learning.',
          type: 'opportunity',
          action: 'Toggle “A/B Test” on Step 1 when creating your campaign.',
        },
      ],
      ab_results: abResults,
      source: 'heuristic',
    };
  }

  const connRate = Math.round((totalConnected / Math.max(1, totalLeads)) * 100);
  const replyRate = totalConnected > 0 ? Math.round((totalReplied / totalConnected) * 100) : 0;

  const insights: DigestInsight[] = [];

  // 1. Top / weakest campaign observation
  const withVolume = campaigns.filter((c) => c.total_leads >= 10);
  if (withVolume.length >= 2) {
    const sortedByConn = [...withVolume].sort(
      (a, b) => b.connected / Math.max(1, b.total_leads) - a.connected / Math.max(1, a.total_leads)
    );
    const top = sortedByConn[0];
    const bottom = sortedByConn[sortedByConn.length - 1];
    const topRate = Math.round((top.connected / Math.max(1, top.total_leads)) * 100);
    const botRate = Math.round((bottom.connected / Math.max(1, bottom.total_leads)) * 100);
    if (top.id !== bottom.id && topRate - botRate >= 8) {
      insights.push({
        title: `“${top.name}” leads acceptance (${topRate}%)`,
        detail: `It is outperforming “${bottom.name}” (${botRate}%) by ${topRate - botRate} percentage points.`,
        type: 'positive',
        action: `Reuse the opener style from “${top.name}” on weaker campaigns.`,
      });
    }
  }

  // 2. Connection / reply bottleneck
  if (connRate < 25) {
    insights.push({
      title: `Connection rate is ${connRate}% (below 30% benchmark)`,
      detail: 'Low acceptance typically signals broad targeting or salesy invitation notes.',
      type: 'warning',
      action: 'Score leads with AI Research and switch to shorter no-link invite notes.',
    });
  } else if (totalConnected >= 10 && replyRate < 12) {
    insights.push({
      title: `Strong accepts (${connRate}%), low replies (${replyRate}%)`,
      detail: `${totalConnected} prospects accepted, so targeting works — the DM follow-up needs tightening.`,
      type: 'warning',
      action: 'Run “Rewrite Human” on your welcome DM and end with one simple question.',
    });
  } else {
    insights.push({
      title: `Healthy funnel: ${connRate}% accept · ${replyRate}% reply`,
      detail: `${totalReplied} replies generated from ${totalMessaged} messaged leads in this window.`,
      type: 'positive',
      action: 'Keep daily pacing steady and double down on campaigns replying above average.',
    });
  }

  // 3. Copy link / failure / weekday / A/B insight
  const winningAb = abResults.find((r) => r.winner === 'A' || r.winner === 'B');
  const linkedCampaign = campaigns.find((c) => c.has_links_in_copy);
  if (winningAb) {
    const winSent = winningAb.winner === 'A' ? winningAb.a_sent : winningAb.b_sent;
    const winRep = winningAb.winner === 'A' ? winningAb.a_replied : winningAb.b_replied;
    const winRate = Math.round((winRep / Math.max(1, winSent)) * 100);
    insights.push({
      title: `A/B winner detected: Variant ${winningAb.winner} (${winRate}%)`,
      detail: `In “${winningAb.campaign_name}”, 80% of traffic now routes automatically to Variant ${winningAb.winner}.`,
      type: 'positive',
      action: 'Promote the winning variant to your main control template.',
    });
  } else if (totalFailed > 0 && totalFailed / Math.max(1, totalLeads) >= 0.08) {
    insights.push({
      title: `${totalFailed} failed actions detected`,
      detail: 'Failures may indicate expired session cookies or stale LinkedIn profile URLs.',
      type: 'warning',
      action: 'Verify connected account health under LinkedIn Accounts.',
    });
  } else if (linkedCampaign) {
    insights.push({
      title: `Links found in “${linkedCampaign.name}” copy`,
      detail: 'First-touch LinkedIn messages without URLs usually earn more replies.',
      type: 'opportunity',
      action: 'Share links only after a prospect shows interest in the inbox.',
    });
  } else if (bestWeekday) {
    insights.push({
      title: `${bestWeekday} drives your strongest reply window`,
      detail: 'Prospects in this range engaged most actively around this day.',
      type: 'opportunity',
      action: `Ensure your operational schedule covers ${bestWeekday} working hours.`,
    });
  } else {
    insights.push({
      title: 'Keep sequences concise and conversational',
      detail: 'Short 2–3 line follow-ups with {{icebreaker}} stay natural inside LinkedIn.',
      type: 'opportunity',
      action: 'Use Auto-Spintax to keep outreach varied across large lists.',
    });
  }

  const headline = `Across ${campaigns.length} campaign${campaigns.length === 1 ? '' : 's'}, you hit ${connRate}% acceptance and ${replyRate}% reply rate (${totalReplied} replies).`;

  return {
    headline,
    insights: insights.slice(0, 3),
    ab_results: abResults,
    source: 'heuristic',
  };
}

export async function generateCampaignDigestWithAi(
  campaigns: DigestCampaignInput[],
  abResults: AbVariantSummary[],
  bestWeekday: string | null,
  config: AiRuntimeConfig
): Promise<CampaignDigestResult> {
  const heuristic = buildDigestHeuristic(campaigns, abResults, bestWeekday);

  if (campaigns.length === 0) return heuristic;

  const aiResult = await callAi(
    {
      system:
        'You are a blunt, helpful GTM campaign coach. Given LinkedIn outreach analytics, return strict JSON with keys: "headline" (1 concise plain-English summary sentence) and "insights" (array of exactly 3 objects, each with "title" max 60 chars, "detail" 1 crisp sentence referencing actual numbers, "type" one of "positive"|"warning"|"opportunity", "action" 1 specific next step).',
      prompt: JSON.stringify({ campaigns, ab_results: abResults, best_weekday: bestWeekday }),
      jsonMode: true,
      temperature: 0.3,
      maxTokens: 420,
    },
    config
  );

  if (aiResult) {
    const parsed = parseJsonFromAi<{ headline?: string; insights?: DigestInsight[] }>(aiResult.text);
    if (parsed?.headline && Array.isArray(parsed.insights) && parsed.insights.length > 0) {
      return {
        headline: parsed.headline.trim(),
        insights: parsed.insights.slice(0, 3).map((ins) => ({
          title: String(ins.title || 'Insight'),
          detail: String(ins.detail || ''),
          type:
            ins.type === 'positive' || ins.type === 'warning' || ins.type === 'opportunity'
              ? ins.type
              : 'opportunity',
          action: String(ins.action || 'Review campaign settings.'),
        })),
        ab_results: abResults,
        source: 'llm',
      };
    }
  }

  return heuristic;
}
