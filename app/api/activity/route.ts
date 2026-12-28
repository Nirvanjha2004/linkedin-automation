import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';

// GET /api/activity — recent automation action logs for transparency
export async function GET(request: NextRequest) {
  try {
    const supabase = await createClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const limit = Math.max(1, Math.min(100, parseInt(searchParams.get('limit') || '25', 10)));

    const { data: logs, error } = await supabase
      .from('action_logs')
      .select(`
        id,
        action_type,
        status,
        error_message,
        created_at,
        campaigns!inner(id, name, user_id),
        leads(id, full_name, first_name, last_name, linkedin_url)
      `)
      .eq('campaigns.user_id', user.id)
      .order('created_at', { ascending: false })
      .limit(limit);

    if (error) throw error;

    return NextResponse.json({ activity: logs ?? [] });
  } catch (err: unknown) {
    console.error('[activity] Error:', err);
    return NextResponse.json({ error: 'Failed to load activity log' }, { status: 500 });
  }
}
