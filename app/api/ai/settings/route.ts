import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { createClient } from '@/lib/supabase/server';
import { encryptSecret } from '@/lib/crypto';
import { loadUserAiContext } from '@/lib/ai/config';

const updateAiSettingsSchema = z.object({
  icp_description: z.string().max(2000).optional(),
  offer_context: z.string().max(2000).optional(),
  default_tone: z.enum(['casual', 'direct', 'founder']).optional(),
  provider: z.enum(['auto', 'openai', 'gemini', 'anthropic']).optional(),
  api_key: z.string().trim().max(300).optional().nullable(),
});

// GET /api/ai/settings
export async function GET() {
  try {
    const supabase = await createClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const ctx = await loadUserAiContext(supabase, user.id);

    return NextResponse.json({
      settings: {
        icp_description: ctx.icpDescription,
        offer_context: ctx.offerContext,
        default_tone: ctx.defaultTone,
        provider: ctx.preferredProvider,
        has_custom_key: ctx.hasCustomKey,
        active_provider: ctx.runtimeConfig.provider,
        active_model: ctx.runtimeConfig.model,
        mode: ctx.runtimeConfig.provider ? 'llm' : 'heuristic',
      },
    });
  } catch (err: unknown) {
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}

// POST /api/ai/settings
export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();
    const parsed = updateAiSettingsSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid AI settings payload' },
        { status: 400 }
      );
    }

    const payload: Record<string, unknown> = {
      user_id: user.id,
      updated_at: new Date().toISOString(),
    };

    if (parsed.data.icp_description !== undefined) {
      payload.icp_description = parsed.data.icp_description;
    }
    if (parsed.data.offer_context !== undefined) {
      payload.offer_context = parsed.data.offer_context;
    }
    if (parsed.data.default_tone !== undefined) {
      payload.default_tone = parsed.data.default_tone;
    }
    if (parsed.data.provider !== undefined) {
      payload.provider = parsed.data.provider;
    }
    if (parsed.data.api_key === null || parsed.data.api_key === '') {
      payload.api_key_encrypted = null;
    } else if (typeof parsed.data.api_key === 'string' && parsed.data.api_key.length > 0) {
      payload.api_key_encrypted = encryptSecret(parsed.data.api_key);
    }

    const { error } = await supabase
      .from('ai_settings')
      .upsert(payload, { onConflict: 'user_id' });

    if (error) {
      return NextResponse.json(
        { error: error.message || 'Failed to save AI settings. Ensure migration 013_ai_features.sql is applied.' },
        { status: 500 }
      );
    }

    const ctx = await loadUserAiContext(supabase, user.id);

    return NextResponse.json({
      success: true,
      settings: {
        icp_description: ctx.icpDescription,
        offer_context: ctx.offerContext,
        default_tone: ctx.defaultTone,
        provider: ctx.preferredProvider,
        has_custom_key: ctx.hasCustomKey,
        active_provider: ctx.runtimeConfig.provider,
        active_model: ctx.runtimeConfig.model,
        mode: ctx.runtimeConfig.provider ? 'llm' : 'heuristic',
      },
    });
  } catch (err: unknown) {
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}
