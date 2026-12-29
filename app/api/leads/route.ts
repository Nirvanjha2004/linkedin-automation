import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';

// GET /api/leads - List leads with pagination + structured & AI-parsed filters
export async function GET(request: NextRequest) {
  try {
    const supabase = await createClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const campaignId = searchParams.get('campaign_id');
    const status = searchParams.get('status');
    const q = searchParams.get('q')?.trim();
    const location = searchParams.get('location')?.trim();
    const minIcpRaw = searchParams.get('min_icp_score');
    const excludeReplied = searchParams.get('exclude_replied') === 'true';
    const page = Math.max(1, parseInt(searchParams.get('page') || '1', 10) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(searchParams.get('limit') || '50', 10) || 50));
    const offset = (page - 1) * limit;

    let query = supabase
      .from('leads')
      .select(`
        *,
        campaigns!inner(user_id)
      `, { count: 'exact' })
      .eq('campaigns.user_id', user.id)
      .order('created_at', { ascending: false })
      .range(offset, offset + limit - 1);

    if (campaignId) {
      query = query.eq('campaign_id', campaignId);
    }
    if (status) {
      query = query.eq('status', status);
    }
    if (excludeReplied) {
      query = query.neq('status', 'replied');
    }
    if (location) {
      query = query.ilike('location', `%${location}%`);
    }
    if (minIcpRaw) {
      const minIcp = parseInt(minIcpRaw, 10);
      if (!Number.isNaN(minIcp)) {
        query = query.gte('icp_score', minIcp);
      }
    }
    if (q) {
      const safe = q.replace(/[%_,()]/g, ' ').trim();
      if (safe) {
        query = query.or(
          `full_name.ilike.%${safe}%,first_name.ilike.%${safe}%,company.ilike.%${safe}%,title.ilike.%${safe}%,headline.ilike.%${safe}%`
        );
      }
    }

    const { data: leads, count, error } = await query;
    if (error) throw error;

    return NextResponse.json({
      leads: leads || [],
      total: count || 0,
      page,
      pages: Math.ceil((count || 0) / limit),
    });
  } catch (err: unknown) {
    const error = err as Error;
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
