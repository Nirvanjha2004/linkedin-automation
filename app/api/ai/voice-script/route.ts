import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { createClient } from '@/lib/supabase/server';
import { loadUserAiContext } from '@/lib/ai/config';
import { generateVoiceNoteScriptWithAi } from '@/lib/ai/voice';

const voiceScriptSchema = z.object({
  lead_id: z.string().uuid(),
});

// POST /api/ai/voice-script
export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();
    const parsed = voiceScriptSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Valid lead_id is required' }, { status: 400 });
    }

    const { data: lead, error: leadErr } = await supabase
      .from('leads')
      .select('id, first_name, full_name, company, title, headline, campaigns!inner(user_id)')
      .eq('id', parsed.data.lead_id)
      .eq('campaigns.user_id', user.id)
      .single();

    if (leadErr || !lead) {
      return NextResponse.json({ error: 'Lead not found' }, { status: 404 });
    }

    const aiCtx = await loadUserAiContext(supabase, user.id);
    const result = await generateVoiceNoteScriptWithAi(
      lead,
      { offerContext: aiCtx.offerContext, tone: aiCtx.defaultTone },
      aiCtx.runtimeConfig
    );

    // Best-effort persist if migration 013 has been applied
    await supabase
      .from('leads')
      .update({ ai_voice_script: result.script })
      .eq('id', lead.id);

    return NextResponse.json(result);
  } catch (err: unknown) {
    console.error('[ai/voice-script] error:', err);
    return NextResponse.json({ error: 'Failed to generate voice-note script' }, { status: 500 });
  }
}
