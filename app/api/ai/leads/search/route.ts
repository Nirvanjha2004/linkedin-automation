import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { createClient } from '@/lib/supabase/server';
import { loadUserAiContext } from '@/lib/ai/config';
import { parseNaturalLanguageLeadQuery } from '@/lib/ai/leads';

const nlSearchSchema = z.object({
  query: z.string().trim().min(1, 'Search query is required').max(300),
});

// POST /api/ai/leads/search — translate plain-English query into structured lead filters
export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();
    const parsed = nlSearchSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid search query' },
        { status: 400 }
      );
    }

    const aiCtx = await loadUserAiContext(supabase, user.id);
    const filters = await parseNaturalLanguageLeadQuery(parsed.data.query, aiCtx.runtimeConfig);

    return NextResponse.json({ filters });
  } catch (err: unknown) {
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}
