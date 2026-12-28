import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { createClient } from '@/lib/supabase/server';
import {
  WEBHOOK_EVENTS,
  generateWebhookSecret,
  validateWebhookUrl,
} from '@/lib/webhooks/dispatcher';

const createWebhookSchema = z.object({
  url: z.string().trim().min(1, 'Webhook URL is required').max(500),
  events: z.array(z.enum(WEBHOOK_EVENTS)).min(1, 'Select at least one event'),
});

const patchWebhookSchema = z.object({
  id: z.string().uuid(),
  is_active: z.boolean().optional(),
  events: z.array(z.enum(WEBHOOK_EVENTS)).min(1).optional(),
});

// GET /api/webhooks
export async function GET() {
  try {
    const supabase = await createClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { data, error } = await supabase
      .from('webhooks')
      .select('id, url, secret, events, is_active, last_triggered_at, last_status_code, created_at')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false });

    if (error) throw error;
    return NextResponse.json({ webhooks: data ?? [] });
  } catch (err: unknown) {
    console.error('[webhooks] GET error:', err);
    return NextResponse.json({ error: 'Failed to load webhooks' }, { status: 500 });
  }
}

// POST /api/webhooks
export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();
    const parsed = createWebhookSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid webhook payload' },
        { status: 400 }
      );
    }

    const urlCheck = validateWebhookUrl(parsed.data.url);
    if (!urlCheck.valid) {
      return NextResponse.json({ error: urlCheck.reason }, { status: 400 });
    }

    const { data, error } = await supabase
      .from('webhooks')
      .insert({
        user_id: user.id,
        url: parsed.data.url,
        secret: generateWebhookSecret(),
        events: parsed.data.events,
        is_active: true,
      })
      .select('id, url, secret, events, is_active, last_triggered_at, last_status_code, created_at')
      .single();

    if (error) throw error;
    return NextResponse.json({ webhook: data }, { status: 201 });
  } catch (err: unknown) {
    console.error('[webhooks] POST error:', err);
    return NextResponse.json({ error: 'Failed to create webhook' }, { status: 500 });
  }
}

// PATCH /api/webhooks
export async function PATCH(request: NextRequest) {
  try {
    const supabase = await createClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();
    const parsed = patchWebhookSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid update payload' },
        { status: 400 }
      );
    }

    const update: Record<string, unknown> = {};
    if (parsed.data.is_active !== undefined) update.is_active = parsed.data.is_active;
    if (parsed.data.events !== undefined) update.events = parsed.data.events;

    const { data, error } = await supabase
      .from('webhooks')
      .update(update)
      .eq('id', parsed.data.id)
      .eq('user_id', user.id)
      .select('id, url, secret, events, is_active, last_triggered_at, last_status_code, created_at')
      .single();

    if (error) throw error;
    return NextResponse.json({ webhook: data });
  } catch (err: unknown) {
    console.error('[webhooks] PATCH error:', err);
    return NextResponse.json({ error: 'Failed to update webhook' }, { status: 500 });
  }
}

// DELETE /api/webhooks?id=<uuid>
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
      .from('webhooks')
      .delete()
      .eq('id', id)
      .eq('user_id', user.id);

    if (error) throw error;
    return NextResponse.json({ success: true });
  } catch (err: unknown) {
    console.error('[webhooks] DELETE error:', err);
    return NextResponse.json({ error: 'Failed to delete webhook' }, { status: 500 });
  }
}
