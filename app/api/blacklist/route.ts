import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { createClient } from '@/lib/supabase/server';

const createBlacklistSchema = z.object({
  entry_type: z.enum(['linkedin_url', 'company', 'domain']),
  value: z.string().trim().min(1, 'Value is required').max(300),
  reason: z.string().trim().max(300).optional().nullable(),
});

// GET /api/blacklist — list user's Do-Not-Contact entries
export async function GET() {
  try {
    const supabase = await createClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { data, error } = await supabase
      .from('lead_blacklist')
      .select('id, entry_type, value, reason, created_at')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false });

    if (error) throw error;
    return NextResponse.json({ entries: data ?? [] });
  } catch (err: unknown) {
    console.error('[blacklist] GET error:', err);
    return NextResponse.json({ error: 'Failed to load blacklist' }, { status: 500 });
  }
}

// POST /api/blacklist — add a Do-Not-Contact entry
export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();
    const parsed = createBlacklistSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid blacklist entry' },
        { status: 400 }
      );
    }

    const { data, error } = await supabase
      .from('lead_blacklist')
      .insert({
        user_id: user.id,
        entry_type: parsed.data.entry_type,
        value: parsed.data.value,
        reason: parsed.data.reason ?? null,
      })
      .select('id, entry_type, value, reason, created_at')
      .single();

    if (error) throw error;
    return NextResponse.json({ entry: data }, { status: 201 });
  } catch (err: unknown) {
    console.error('[blacklist] POST error:', err);
    return NextResponse.json({ error: 'Failed to add blacklist entry' }, { status: 500 });
  }
}

// DELETE /api/blacklist?id=<uuid> — remove an entry
export async function DELETE(request: NextRequest) {
  try {
    const supabase = await createClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const id = new URL(request.url).searchParams.get('id');
    if (!id) {
      return NextResponse.json({ error: 'id is required' }, { status: 400 });
    }

    const { error } = await supabase
      .from('lead_blacklist')
      .delete()
      .eq('id', id)
      .eq('user_id', user.id);

    if (error) throw error;
    return NextResponse.json({ success: true });
  } catch (err: unknown) {
    console.error('[blacklist] DELETE error:', err);
    return NextResponse.json({ error: 'Failed to remove blacklist entry' }, { status: 500 });
  }
}
