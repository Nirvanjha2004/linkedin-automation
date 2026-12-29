import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { loadUserAiContext } from '@/lib/ai/config';
import {
  generateCampaignDigestWithAi,
  type AbVariantSummary,
  type DigestCampaignInput,
} from '@/lib/ai/analytics';

const CONNECTED_STATUSES = new Set([
  'connected',
  'message_sent',
  'followup_1_sent',
  'followup_2_sent',
  'replied',
  'completed',
]);
const MESSAGED_STATUSES = new Set([
  'message_sent',
  'followup_1_sent',
  'followup_2_sent',
  'replied',
  'completed',
]);
const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

// GET /api/ai/analytics/digest?days=30&account_id=all
export async function GET(request: NextRequest) {
  try {
    const supabase = await createClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const daysParam = searchParams.get('days');
    const accountId = searchParams.get('account_id');
    const filterAccountId = accountId && accountId !== 'all' ? accountId : null;
    const days =
      daysParam && daysParam !== 'all'
        ? Math.max(1, Math.min(365, parseInt(daysParam, 10) || 30))
        : null;
    const sinceIso = days ? new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString() : null;

    let campQuery = supabase
      .from('campaigns')
      .select('id, name, status, message_templates')
      .eq('user_id', user.id);
    if (filterAccountId) campQuery = campQuery.eq('linkedin_account_id', filterAccountId);

    const { data: campaigns, error: campErr } = await campQuery;
    if (campErr) throw campErr;

    const aiCtx = await loadUserAiContext(supabase, user.id);
    if (!campaigns?.length) {
      const emptyDigest = await generateCampaignDigestWithAi([], [], null, aiCtx.runtimeConfig);
      return NextResponse.json({ digest: emptyDigest });
    }

    const campaignIds = campaigns.map((c) => c.id);
    let leadsQuery = supabase
      .from('leads')
      .select('campaign_id, status, replied_at, custom_fields')
      .in('campaign_id', campaignIds);
    if (sinceIso) leadsQuery = leadsQuery.gte('created_at', sinceIso);

    const { data: leads } = await leadsQuery;
    const leadRows = leads ?? [];

    const statsMap = new Map<
      string,
      { total: number; conn: number; msg: number; rep: number; fail: number; aS: number; aR: number; bS: number; bR: number }
    >();
    const weekdayReplies = new Map<number, number>();

    for (const lead of leadRows) {
      let s = statsMap.get(lead.campaign_id);
      if (!s) {
        s = { total: 0, conn: 0, msg: 0, rep: 0, fail: 0, aS: 0, aR: 0, bS: 0, bR: 0 };
        statsMap.set(lead.campaign_id, s);
      }
      s.total++;
      if (CONNECTED_STATUSES.has(lead.status)) s.conn++;
      if (MESSAGED_STATUSES.has(lead.status)) s.msg++;
      if (lead.status === 'replied') {
        s.rep++;
        if (lead.replied_at) {
          const wd = new Date(lead.replied_at).getUTCDay();
          weekdayReplies.set(wd, (weekdayReplies.get(wd) ?? 0) + 1);
        }
      }
      if (lead.status === 'failed') s.fail++;

      const ab = lead.custom_fields?.ab_variant;
      if (ab === 'A') {
        s.aS++;
        if (lead.status === 'replied') s.aR++;
      } else if (ab === 'B') {
        s.bS++;
        if (lead.status === 'replied') s.bR++;
      }
    }

    const digestInputs: DigestCampaignInput[] = campaigns.map((c) => {
      const s = statsMap.get(c.id) ?? { total: 0, conn: 0, msg: 0, rep: 0, fail: 0 };
      const copyBlob = JSON.stringify(c.message_templates ?? {});
      return {
        id: c.id,
        name: c.name,
        status: c.status,
        total_leads: s.total,
        connected: s.conn,
        message_sent: s.msg,
        replied: s.rep,
        failed: s.fail,
        has_links_in_copy: /https?:\/\//i.test(copyBlob),
      };
    });

    const abResults: AbVariantSummary[] = [];
    for (const c of campaigns) {
      const s = statsMap.get(c.id);
      if (!s || (s.aS === 0 && s.bS === 0)) continue;
      let winner: AbVariantSummary['winner'] = 'collecting';
      if (s.aS >= 15 && s.bS >= 15) {
        const ra = s.aR / s.aS;
        const rb = s.bR / s.bS;
        winner = ra > rb ? 'A' : rb > ra ? 'B' : 'tie';
      }
      abResults.push({
        campaign_id: c.id,
        campaign_name: c.name,
        a_sent: s.aS,
        a_replied: s.aR,
        b_sent: s.bS,
        b_replied: s.bR,
        winner,
      });
    }

    let bestWeekday: string | null = null;
    let bestCount = 0;
    for (const [day, count] of weekdayReplies.entries()) {
      if (count > bestCount) {
        bestCount = count;
        bestWeekday = WEEKDAYS[day];
      }
    }

    const digest = await generateCampaignDigestWithAi(
      digestInputs,
      abResults,
      bestWeekday,
      aiCtx.runtimeConfig
    );

    return NextResponse.json({ digest });
  } catch (err: unknown) {
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}
