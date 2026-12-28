import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { buildDailyTimeSeries, buildFunnelStages, type AnalyticsLeadRow } from '@/lib/analytics/metrics';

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

// GET /api/analytics?days=30&account_id=all
// Server-side campaign, funnel, and daily time-series analytics with date-range & account filters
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

    const [accountsRes, campaignsRes] = await Promise.all([
      supabase
        .from('linkedin_accounts')
        .select('id, name')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false }),
      (() => {
        let q = supabase
          .from('campaigns')
          .select('id, name, status, linkedin_account_id, actions_today, actions_total')
          .eq('user_id', user.id)
          .order('created_at', { ascending: false });
        if (filterAccountId) q = q.eq('linkedin_account_id', filterAccountId);
        return q;
      })(),
    ]);

    if (campaignsRes.error) throw campaignsRes.error;

    const accounts = accountsRes.data ?? [];
    const campaignList = campaignsRes.data ?? [];

    if (!campaignList.length) {
      return NextResponse.json({
        campaigns: [],
        accounts,
        funnel: buildFunnelStages([]),
        timeseries: buildDailyTimeSeries([], days ?? 30),
        days: daysParam ?? 'all',
        account_id: filterAccountId ?? 'all',
      });
    }

    const campaignIds = campaignList.map((c) => c.id);

    let leadsQuery = supabase
      .from('leads')
      .select('campaign_id, status, created_at, connection_sent_at, connected_at, message_sent_at, replied_at')
      .in('campaign_id', campaignIds);

    if (sinceIso) {
      leadsQuery = leadsQuery.gte('created_at', sinceIso);
    }

    const { data: leads, error: leadsError } = await leadsQuery;
    if (leadsError) throw leadsError;

    const leadRows = (leads ?? []) as Array<AnalyticsLeadRow & { campaign_id: string }>;

    type LeadStats = {
      total_leads: number;
      connected: number;
      message_sent: number;
      replied: number;
      failed: number;
    };

    const statsByCampaign = new Map<string, LeadStats>();
    for (const lead of leadRows) {
      let s = statsByCampaign.get(lead.campaign_id);
      if (!s) {
        s = { total_leads: 0, connected: 0, message_sent: 0, replied: 0, failed: 0 };
        statsByCampaign.set(lead.campaign_id, s);
      }
      s.total_leads++;
      if (CONNECTED_STATUSES.has(lead.status)) s.connected++;
      if (MESSAGED_STATUSES.has(lead.status)) s.message_sent++;
      if (lead.status === 'replied') s.replied++;
      if (lead.status === 'failed') s.failed++;
    }

    const enriched = campaignList.map((c) => ({
      ...c,
      stats: statsByCampaign.get(c.id) ?? {
        total_leads: 0,
        connected: 0,
        message_sent: 0,
        replied: 0,
        failed: 0,
      },
    }));

    const funnel = buildFunnelStages(leadRows);
    const timeseries = buildDailyTimeSeries(leadRows, days ?? 30);

    return NextResponse.json({
      campaigns: enriched,
      accounts,
      funnel,
      timeseries,
      days: daysParam ?? 'all',
      account_id: filterAccountId ?? 'all',
    });
  } catch (err: unknown) {
    console.error('[analytics] Error:', err);
    return NextResponse.json({ error: 'Failed to load analytics' }, { status: 500 });
  }
}
