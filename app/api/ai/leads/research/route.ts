import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { createClient } from '@/lib/supabase/server';
import { loadUserAiContext } from '@/lib/ai/config';
import { researchLeadWithAi } from '@/lib/ai/leads';

const researchSchema = z.object({
  lead_ids: z.array(z.string().uuid()).min(1).max(25),
});

// POST /api/ai/leads/research — generate ICP score (0–100), reason, and {{icebreaker}}
export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();
    const parsed = researchSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Provide 1–25 valid lead_ids' },
        { status: 400 }
      );
    }

    const { data: campaigns } = await supabase
      .from('campaigns')
      .select('id')
      .eq('user_id', user.id);

    const campaignIds = (campaigns ?? []).map((c: { id: string }) => c.id);
    if (!campaignIds.length) {
      return NextResponse.json({ error: 'No campaigns found' }, { status: 404 });
    }

    const { data: leads, error: leadsError } = await supabase
      .from('leads')
      .select('id, first_name, last_name, full_name, company, title, headline, location, custom_fields')
      .in('id', parsed.data.lead_ids)
      .in('campaign_id', campaignIds);

    if (leadsError) throw leadsError;
    if (!leads?.length) {
      return NextResponse.json({ error: 'No matching leads found' }, { status: 404 });
    }

    const aiCtx = await loadUserAiContext(supabase, user.id);
    const nowIso = new Date().toISOString();

    const results = await Promise.all(
      leads.map(async (lead) => {
        const res = await researchLeadWithAi(
          lead,
          { icpDescription: aiCtx.icpDescription, offerContext: aiCtx.offerContext },
          aiCtx.runtimeConfig
        );

        const nextCustomFields = {
          ...(lead.custom_fields && typeof lead.custom_fields === 'object' ? lead.custom_fields : {}),
          icebreaker: res.ai_icebreaker,
        };

        await supabase
          .from('leads')
          .update({
            icp_score: res.icp_score,
            icp_reason: res.icp_reason,
            ai_icebreaker: res.ai_icebreaker,
            ai_researched_at: nowIso,
            custom_fields: nextCustomFields,
          })
          .eq('id', lead.id);

        return {
          id: lead.id,
          icp_score: res.icp_score,
          icp_reason: res.icp_reason,
          ai_icebreaker: res.ai_icebreaker,
          custom_fields: nextCustomFields,
          source: res.source,
        };
      })
    );

    return NextResponse.json({
      results,
      mode: results[0]?.source ?? 'heuristic',
    });
  } catch (err: unknown) {
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}
