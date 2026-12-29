import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { createClient } from '@/lib/supabase/server';
import { generateMcpApiKey } from '@/lib/mcp/server';

const createKeySchema = z.object({
  name: z.string().trim().min(1).max(80).optional(),
});

// GET /api/ai/mcp-keys
export async function GET() {
  try {
    const supabase = await createClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { data, error } = await supabase
      .from('mcp_api_keys')
      .select('id, name, key_prefix, last_used_at, created_at')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false });

    if (error) {
      if ((error as { code?: string }).code === '42P01') {
        return NextResponse.json({ keys: [], migration_required: true });
      }
      throw error;
    }

    return NextResponse.json({ keys: data ?? [] });
  } catch (err: unknown) {
    console.error('[ai/mcp-keys] GET error:', err);
    return NextResponse.json({ error: 'Failed to load MCP keys' }, { status: 500 });
  }
}

// POST /api/ai/mcp-keys
export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const rawBody = await request.json().catch(() => ({}));
    const parsed = createKeySchema.safeParse(rawBody);
    const name = parsed.success && parsed.data.name ? parsed.data.name : 'Default MCP Client';

    const { plaintext, prefix, hash } = generateMcpApiKey();

    const { data, error } = await supabase
      .from('mcp_api_keys')
      .insert({
        user_id: user.id,
        name,
        key_prefix: prefix,
        key_hash: hash,
      })
      .select('id, name, key_prefix, last_used_at, created_at')
      .single();

    if (error) {
      if ((error as { code?: string }).code === '42P01') {
        return NextResponse.json(
          { error: 'Please apply migration 013_ai_features.sql in Supabase first.' },
          { status: 503 }
        );
      }
      throw error;
    }

    return NextResponse.json({ key: data, plaintext }, { status: 201 });
  } catch (err: unknown) {
    console.error('[ai/mcp-keys] POST error:', err);
    return NextResponse.json({ error: 'Failed to create MCP key' }, { status: 500 });
  }
}

// DELETE /api/ai/mcp-keys?id=<uuid>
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
      .from('mcp_api_keys')
      .delete()
      .eq('id', id)
      .eq('user_id', user.id);

    if (error) throw error;
    return NextResponse.json({ success: true });
  } catch (err: unknown) {
    console.error('[ai/mcp-keys] DELETE error:', err);
    return NextResponse.json({ error: 'Failed to revoke MCP key' }, { status: 500 });
  }
}
