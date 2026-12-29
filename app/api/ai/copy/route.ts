import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { createClient } from '@/lib/supabase/server';
import { loadUserAiContext } from '@/lib/ai/config';
import {
  checkCopyRiskWithAi,
  generateAutoSpintaxWithAi,
  rewriteCopyWithAi,
} from '@/lib/ai/copy';

const copyActionSchema = z.object({
  action: z.enum(['rewrite', 'risk_check', 'spintax']),
  text: z.string().max(4000),
  step_type: z.enum(['connection_request', 'message']).default('message'),
  tone: z.enum(['casual', 'direct', 'founder']).optional(),
});

// POST /api/ai/copy — rewrite human, check reply risk, or generate auto-spintax
export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();
    const parsed = copyActionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid copy request' },
        { status: 400 }
      );
    }

    const aiCtx = await loadUserAiContext(supabase, user.id);
    const tone = parsed.data.tone ?? aiCtx.defaultTone;

    if (parsed.data.action === 'rewrite') {
      const result = await rewriteCopyWithAi(
        parsed.data.text,
        { tone, stepType: parsed.data.step_type, offerContext: aiCtx.offerContext },
        aiCtx.runtimeConfig
      );
      return NextResponse.json({ result });
    }

    if (parsed.data.action === 'risk_check') {
      const result = await checkCopyRiskWithAi(
        parsed.data.text,
        parsed.data.step_type,
        aiCtx.runtimeConfig
      );
      return NextResponse.json({ result });
    }

    const result = await generateAutoSpintaxWithAi(
      parsed.data.text,
      parsed.data.step_type,
      aiCtx.runtimeConfig
    );
    return NextResponse.json({ result });
  } catch (err: unknown) {
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}
