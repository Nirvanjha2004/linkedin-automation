import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { createClient } from '@/lib/supabase/server';
import { loadUserAiContext } from '@/lib/ai/config';
import { analyzeReplyWithAi } from '@/lib/ai/inbox';
import { toggleLeadStageTag } from '@/lib/inbox/helpers';

const analyzeSchema = z.object({
  conversation_id: z.string().uuid(),
});

// POST /api/ai/inbox/analyze — classify sentiment, detect snooze date, and auto-tag lead
export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();
    const parsed = analyzeSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Valid conversation_id required' }, { status: 400 });
    }

    const { data: conv, error: convErr } = await supabase
      .from('conversations')
      .select('id, lead_id, leads(tags)')
      .eq('id', parsed.data.conversation_id)
      .eq('user_id', user.id)
      .single();

    if (convErr || !conv) {
      return NextResponse.json({ error: 'Conversation not found' }, { status: 404 });
    }

    const { data: inboundMsg } = await supabase
      .from('messages')
      .select('content_text')
      .eq('conversation_id', conv.id)
      .eq('direction', 'inbound')
      .order('sent_at', { ascending: false })
      .limit(1)
      .maybeSingle();

    if (!inboundMsg?.content_text) {
      return NextResponse.json({ error: 'No inbound reply found yet to analyze' }, { status: 400 });
    }

    const aiCtx = await loadUserAiContext(supabase, user.id);
    const analysis = await analyzeReplyWithAi(inboundMsg.content_text, aiCtx.runtimeConfig);

    await supabase
      .from('conversations')
      .update({
        ai_sentiment: analysis.sentiment,
        ai_next_step: analysis.suggested_next_step,
        snoozed_until: analysis.snoozed_until,
        snooze_reason: analysis.snooze_reason,
      })
      .eq('id', conv.id)
      .eq('user_id', user.id);

    const leadRel = Array.isArray(conv.leads) ? conv.leads[0] : conv.leads;
    let updatedTags: string[] = Array.isArray(leadRel?.tags) ? leadRel.tags : [];

    if (analysis.pipeline_stage) {
      updatedTags = toggleLeadStageTag(
        updatedTags.filter((t) => t !== analysis.pipeline_stage),
        analysis.pipeline_stage
      );
      await supabase
        .from('leads')
        .update({ tags: updatedTags })
        .eq('id', conv.lead_id);
    }

    return NextResponse.json({ analysis, tags: updatedTags });
  } catch (err: unknown) {
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}
