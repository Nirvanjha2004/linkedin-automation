import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';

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

// GET /api/analytics?days=30
// Server-side campaign & funnel analytics aggregation with date-range filtering
export async function GET(request: NextRequest) {
  try {
    const supabase = await createClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const daysParam = searchParams.get('days');
    const days = daysParam && daysParam !== 'all' ? Math.max(1, Math.min(365, parseInt(daysParam, 10) || 30)) : null;
    const sinceIso = days ? new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString() : null;

    const { data: campaigns, error: campError } = await supabase
      .from('campaigns')
      .select('id, name, status, actions_today, actions_total')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false });

    if (campError) throw campError;

    const campaignList = campaigns ?? [];
    if (!campaignList.length) {
      return NextResponse.json({ campaigns: [], days: daysParam ?? 'all' });
    }

    let leadsQuery = supabase
      .from('leads')
      .select('campaign_id, status, created_at, campaigns!inner(user_id)')
      .eq('campaigns.user_id', user.id);

    if (sinceIso) {
      leadsQuery = leadsQuery.gte('created_at', sinceIso);
    }

    const { data: leads, error: leadsError } = await leadsQuery;
    if (leadsError) throw leadsError;

    type LeadStats = {
      total_leads: number;
      connected: number;
      message_sent: number;
      replied: number;
      failed: number;
    };

    const statsByCampaign = new Map<string, LeadStats>();
    for (const lead of leads ?? []) {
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

    return NextResponse.json({
      campaigns: enriched,
      days: daysParam ?? 'all',
    });
  } catch (err: unknown) {
    console.error('[analytics] Error:', err);
    return NextResponse.json({ error: 'Failed to load analytics' }, { status: 500 });
  }
}
