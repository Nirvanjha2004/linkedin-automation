import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { createClient } from '@/lib/supabase/server';
import { loadUserAiContext } from '@/lib/ai/config';
import { summarizeConversationWithAi } from '@/lib/ai/inbox';

const summarizeSchema = z.object({
  conversation_id: z.string().uuid(),
});

// POST /api/ai/inbox/summarize — 2-bullet thread recap + suggested next action
export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();
    const parsed = summarizeSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Valid conversation_id required' }, { status: 400 });
    }

    const { data: conv, error: convErr } = await supabase
      .from('conversations')
      .select('id, leads(full_name, first_name)')
      .eq('id', parsed.data.conversation_id)
      .eq('user_id', user.id)
      .single();

    if (convErr || !conv) {
      return NextResponse.json({ error: 'Conversation not found' }, { status: 404 });
    }

    const { data: messages } = await supabase
      .from('messages')
      .select('direction, content_text, sent_at')
      .eq('conversation_id', conv.id)
      .order('sent_at', { ascending: true })
      .limit(20);

    const leadRel = Array.isArray(conv.leads) ? conv.leads[0] : conv.leads;
    const leadName = leadRel?.full_name || leadRel?.first_name || 'the lead';

    const aiCtx = await loadUserAiContext(supabase, user.id);
    const result = await summarizeConversationWithAi(
      (messages ?? []).map((m) => ({
        direction: m.direction === 'outbound' ? 'outbound' : 'inbound',
        content_text: m.content_text || '',
        sent_at: m.sent_at,
      })),
      leadName,
      aiCtx.runtimeConfig
    );

    await supabase
      .from('conversations')
      .update({
        ai_summary: result.bullets.join('\n'),
        ai_next_step: result.next_step,
      })
      .eq('id', conv.id)
      .eq('user_id', user.id);

    return NextResponse.json(result);
  } catch (err: unknown) {
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}
